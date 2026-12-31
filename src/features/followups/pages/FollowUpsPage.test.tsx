import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeSession } from '../../../test/session'
import { FollowUpsPage } from './FollowUpsPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const ITEM = {
  id: 'F1', patient: { id: 'P1', name: 'Max', code: 'PAC-000001' }, type: 'llamada', type_label: 'Llamada', reason: 'Revisar vómitos', priority: 'normal', due_on: '2020-01-01',
  overdue: true, status: 'pending', result_label: null, assignee: null, assignee_role: 'receptionist', events: [],
}

function setup(path: string, permissions: string[], item: typeof ITEM & { recipient?: unknown } = ITEM) {
  const calls: { url: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
      if (init?.method === 'POST') {
        calls.push({ url, body: JSON.parse(String(init.body)) })
        return json({ data: ITEM }, 201)
      }
      if (url.includes('/catalogs/follow_up_type')) return json({ data: [{ code: 'llamada', name: 'Llamada' }] })
      if (url.endsWith('/follow-ups/F1')) return json({ data: item })
      if (url.includes('/follow-ups?')) return json({ data: [ITEM] })
      return json({ data: [] })
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <FollowUpsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { calls }
}

afterEach(() => vi.unstubAllGlobals())

describe('FollowUpsPage', () => {
  it('marca lo vencido y quien solo ve no puede registrar nada', async () => {
    setup('/seguimientos', ['followup.record.view'])
    const user = userEvent.setup()

    const list = await screen.findByRole('list', { name: 'Seguimientos' })
    expect(within(list).getByText('Vencido')).toBeInTheDocument()
    await user.click(within(list).getByRole('button', { name: /Abrir seguimiento de Max/ }))
    await screen.findByRole('button', { name: 'Volver a la lista' })
    expect(screen.queryByRole('button', { name: 'Registrar contacto' })).not.toBeInTheDocument()
  })

  it('registra un contacto sin respuesta; la evaluación exige permiso clínico', async () => {
    const { calls } = setup('/seguimientos', ['followup.record.view', 'followup.record.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Abrir seguimiento de Max/ }))
    await user.click(await screen.findByRole('button', { name: 'Registrar contacto' }))
    expect(screen.queryByRole('button', { name: 'Evaluación' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: '¿Respondió?' }))
    await user.click(await screen.findByRole('option', { name: 'No respondió' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(calls[0]?.body).toEqual({ kind: 'contact', channel: 'phone', reached: false, note: null }))
  })

  it('envía el correo al titular; con fotos abiertas, Escape cierra solo esa ventana', async () => {
    const { calls } = setup('/seguimientos', ['followup.record.view', 'followup.record.manage', 'clinical.encounter.view', 'clinical.encounter.edit'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Abrir seguimiento de Max/ }))
    await user.click(await screen.findByRole('button', { name: '+ Subir archivo' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Subir archivo' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Enviar correo' }))
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(calls[0]?.url).toContain('/follow-ups/F1/message'))
    expect(calls[0]?.body).toEqual({ message: 'Queremos saber cómo sigue Max. Respóndenos o llámanos cuando puedas.' })
  })

  it('si no se le puede escribir al titular, lo explica y no deja enviar', async () => {
    setup('/seguimientos', ['followup.record.view', 'followup.record.manage'], { ...ITEM, recipient: { name: 'Ana Torres', email: null, blocked: 'El titular no tiene correo registrado.' } })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Abrir seguimiento de Max/ }))
    await user.click(await screen.findByRole('button', { name: 'Enviar correo' }))

    expect(screen.getByText('El titular no tiene correo registrado.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled()
  })

  it('desde una consulta abre el formulario y liga el seguimiento a ella', async () => {
    const { calls } = setup('/seguimientos?paciente=P1&consulta=C1', ['followup.record.view', 'followup.record.manage'])
    const user = userEvent.setup()

    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('combobox', { name: 'Tipo de seguimiento' }))
    await user.click(await screen.findByRole('option', { name: 'Llamada' }))
    await user.type(within(dialog).getByLabelText('Qué hay que controlar'), 'Revisar la herida')
    await user.type(within(dialog).getByLabelText('Para cuándo'), '2099-01-01')
    await user.click(within(dialog).getByRole('button', { name: 'Programar seguimiento' }))

    await waitFor(() => expect(calls[0]?.body).toMatchObject({ patient_id: 'P1', source_type: 'encounter', source_id: 'C1', assignee: 'me' }))
  })
})
