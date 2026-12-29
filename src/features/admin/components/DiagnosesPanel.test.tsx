import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DiagnosesPanel } from './DiagnosesPanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const row = (extra: Record<string, unknown>) => ({
  id: 'D1', name: 'Gastritis', synonyms: ['Inflamación gástrica'], classification: 'digestive', classification_label: 'Digestivo',
  species: ['dog'], is_zoonotic: false, risk: 'low', risk_label: 'Bajo', is_active: true, replaced_by: null, ...extra,
})

function setup() {
  const calls: { url: string; method: string; body: Record<string, unknown> }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST' || init?.method === 'PATCH') {
        calls.push({ url, method: init.method, body: JSON.parse(String(init.body)) as Record<string, unknown> })
        return json({ data: row({}) }, 201)
      }
      if (url.includes('/clinical/diagnosis-options'))
        return json({ data: { classifications: [{ value: 'digestive', label: 'Digestivo' }], risks: [{ value: 'low', label: 'Bajo' }] } })
      if (url.includes('/clinical/diagnoses')) return json({ data: [row({}), row({ id: 'D2', name: 'Enteritis', synonyms: [], species: [] })] })
      if (url.includes('/catalogs/species')) return json({ data: [{ code: 'dog', name: 'Perro' }, { code: 'cat', name: 'Gato' }] })
      return json({}, 404)
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DiagnosesPanel />
    </QueryClientProvider>,
  )
  return { calls }
}

afterEach(() => vi.unstubAllGlobals())

describe('DiagnosesPanel', () => {
  it('lista los diagnósticos con sus otros nombres y especies', async () => {
    setup()

    expect(await screen.findByText('Inflamación gástrica')).toBeInTheDocument()
    expect(await screen.findByRole('cell', { name: 'Perro' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'Todas' })).toBeInTheDocument()
  })

  it('crea un diagnóstico con sus otros nombres separados por comas', async () => {
    const { calls } = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: '+ Nuevo diagnóstico' }))
    const form = screen.getByRole('form', { name: 'Nuevo diagnóstico' })
    await user.type(within(form).getByLabelText('Nombre'), 'Colitis')
    await user.type(within(form).getByLabelText('Otros nombres (opcional)'), 'Inflamación del colon, ')
    await user.click(within(form).getByRole('combobox', { name: 'Clasificación' }))
    await user.click(await screen.findByRole('option', { name: 'Digestivo' }))
    await user.click(within(form).getByLabelText('Gato'))
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]?.body).toEqual({ name: 'Colitis', synonyms: ['Inflamación del colon'], classification: 'digestive', risk: 'low', species: ['cat'], is_zoonotic: false })
  })

  it('al desactivar permite indicar el diagnóstico que lo sustituye', async () => {
    const { calls } = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Editar Gastritis' }))
    const form = screen.getByRole('form', { name: 'Editar Gastritis' })
    await user.click(within(form).getByLabelText('Disponible para anotar en las consultas'))
    await user.click(within(form).getByRole('combobox', { name: 'Sustituido por (opcional)' }))
    await user.click(await screen.findByRole('option', { name: 'Enteritis' }))
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]?.url).toContain('/clinical/diagnoses/D1')
    expect(calls[0]?.body).toMatchObject({ is_active: false, replaced_by: 'D2' })
  })
})
