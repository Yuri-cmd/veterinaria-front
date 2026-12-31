import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeSession } from '../../../test/session'
import { PreventivePage } from './PreventivePage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const PRODUCT = { id: 'V1', name: 'Vacuna de prueba', kind: 'vaccine', kind_label: 'Vacuna', species: ['dog'], manufacturer: null, route: null, is_active: true, protocols: [] }
const APPLICATION = {
  id: 'A1', product_id: 'V1', product_name: 'Vacuna de prueba', kind_label: 'Vacuna', applied_on: '2026-01-10', dose_number: 1, dose: null, route: null, site: null, lot: 'L-9',
  is_external: false, professional: 'Sofía Martínez', notes: null, voided: false, void_reason: null,
  reactions: [{ id: 'R1', severity: 'mild', description: 'Hinchazón', management: null, occurred_on: '2026-01-10' }],
}
const SCHEDULE = { id: 'S1', product_id: 'V1', product_name: 'Vacuna de prueba', due_on: '2020-01-01', confirmed: false, reason: null }
const DUE = { ...SCHEDULE, overdue: true, reminder: { status: 'suppressed', label: 'Sin correo: llamar' }, patient: { id: 'P1', name: 'Max', code: 'PAC-000001' }, owner: { name: 'Ana Torres', phone: '999111222' } }

function setup(path: string, permissions: string[]) {
  const calls: { url: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
      if (init?.method === 'POST') {
        calls.push({ url, body: JSON.parse(String(init.body)) })
        return json({ data: {} }, 201)
      }
      if (url.includes('/patients/P1/alerts') && !url.includes('/preventive/')) return json({ data: [{ id: 'A1', origin: 'allergy', kind: 'allergy', severity: 'critical', title: 'Alergia: Penicilina', detail: null, lock_version: null }] })
      if (url.includes('/preventive/patients/')) return json({ data: { patient: { id: 'P1', name: 'Max', code: 'PAC-000001', species: 'dog', deceased: false }, applications: [APPLICATION], schedules: [SCHEDULE] } })
      if (url.includes('/preventive/products')) return json({ data: [PRODUCT] })
      if (url.includes('/preventive/due')) return json({ data: [DUE] })
      return json({ data: [] })
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <PreventivePage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { calls }
}

afterEach(() => vi.unstubAllGlobals())

describe('PreventivePage', () => {
  it('muestra a quién llamar, con el teléfono, y no ofrece el catálogo sin permiso', async () => {
    setup('/preventiva', ['preventive.record.view'])

    const list = await screen.findByRole('list', { name: 'Refuerzos pendientes' })
    expect(within(list).getByText(/Ana Torres · 999111222/)).toBeInTheDocument()
    expect(within(list).getByText('Vencido')).toBeInTheDocument()
    expect(within(list).getByText('Sin correo: llamar')).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Catálogo y protocolos' })).not.toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: 'Confirmar fecha' })).not.toBeInTheDocument()
  })

  it('con reacción previa no deja guardar hasta confirmarlo', async () => {
    const { calls } = setup('/preventiva?paciente=P1', ['preventive.record.view', 'preventive.record.apply'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: '+ Registrar aplicación' }))
    const dialog = screen.getByRole('dialog')
    expect(await within(dialog).findByText('Alergia: Penicilina')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('Vía'), 'Subcutánea')
    await user.click(within(dialog).getByRole('combobox', { name: 'Producto' }))
    await user.click(await screen.findByRole('option', { name: 'Vacuna de prueba (Vacuna)' }))
    expect(within(dialog).getByRole('button', { name: 'Guardar aplicación' })).toBeDisabled()
    await user.click(within(dialog).getByRole('checkbox', { name: 'Lo revisé y decido aplicarlo' }))
    await user.click(within(dialog).getByRole('button', { name: 'Guardar aplicación' }))

    await waitFor(() => expect(calls[0]?.body).toMatchObject({ patient_id: 'P1', product_id: 'V1', acknowledge_reaction: true, is_external: false, route: 'Subcutánea' }))
  })

  it('quien no aplica ve el carné en PDF pero no registra', async () => {
    setup('/preventiva?paciente=P1', ['preventive.record.view'])

    expect(await screen.findByRole('link', { name: 'Carné PDF' })).toHaveAttribute('href', '/api/v1/preventive/patients/P1/card')
    expect(screen.queryByRole('button', { name: '+ Registrar aplicación' })).not.toBeInTheDocument()
  })
})
