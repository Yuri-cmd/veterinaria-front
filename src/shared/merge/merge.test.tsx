import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MergeDialog } from './MergeDialog'
import { MergeHistory } from './MergeHistory'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const problem = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify({ title: 'Error', status, ...body }), { status, headers: { 'Content-Type': 'application/problem+json' } })

const CURRENT = { id: 'P1', title: 'Provisional PAC-0001', subtitle: 'Canino · marrón' }
const OTHER = { id: 'P2', title: 'Rex', subtitle: 'Canino · Titular: Ana Ruiz' }

function wrap(children: React.ReactNode) {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
}

afterEach(() => vi.unstubAllGlobals())

describe('MergeDialog', () => {
  const dialog = (onClose = vi.fn(), defaultKeep: 'current' | 'other' = 'current') =>
    render(wrap(<MergeDialog entity="patient" current={CURRENT} defaultKeep={defaultKeep} useSearch={() => ({ data: [CURRENT, OTHER], isFetching: false })} onClose={onClose} />))

  it('no ofrece fusionar un registro consigo mismo y pide el motivo antes de confirmar', async () => {
    const user = userEvent.setup()
    dialog()

    await user.type(screen.getByLabelText('Busca al otro paciente'), 'Re')
    expect(screen.queryByRole('button', { name: /Provisional PAC-0001/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Rex/ }))

    expect(screen.getByText(/queda como «fusionado»/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Conservar Provisional PAC-0001' })).toBeChecked()
  })

  it('un provisional se funde en el expediente real: conserva al otro por defecto y envía el motivo', async () => {
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => json({ data: { id: 'M1' } }, 201))
    vi.stubGlobal('fetch', fetchMock)
    const onClose = vi.fn()
    const user = userEvent.setup()
    dialog(onClose, 'other')

    await user.type(screen.getByLabelText('Busca al otro paciente'), 'Re')
    await user.click(screen.getByRole('button', { name: /Rex/ }))
    expect(screen.getByRole('radio', { name: 'Conservar Rex' })).toBeChecked()
    await user.type(screen.getByLabelText('Motivo'), 'Era el perro que llegó de emergencia')
    await user.click(screen.getByRole('button', { name: /Fusionar/ }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/patients/P2/merge')) as [string, RequestInit]
    expect(JSON.parse(String(call[1].body))).toEqual({ source_id: 'P1', reason: 'Era el perro que llegó de emergencia' })
  })

  it('muestra el error del servidor y no cierra', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => problem(409, { detail: 'Los dos pacientes tienen una admisión abierta.', code: 'both_admitted' })))
    const onClose = vi.fn()
    const user = userEvent.setup()
    dialog(onClose)

    await user.type(screen.getByLabelText('Busca al otro paciente'), 'Re')
    await user.click(screen.getByRole('button', { name: /Rex/ }))
    await user.type(screen.getByLabelText('Motivo'), 'Mismo animal registrado dos veces')
    await user.click(screen.getByRole('button', { name: /Fusionar/ }))

    expect(await screen.findByText(/admisión abierta/)).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('MergeHistory', () => {
  const LOG = {
    id: 'M1', entity: 'client', survivor_id: 'C1', merged_id: 'C2', merged_label: 'Ana Ruiz', reason: 'Mismo DNI', moved: { patient_owners: 2, appointments: 1 },
    created_at: '2027-01-14T15:00:00Z', undone: false, undone_at: null,
  }

  it('no muestra nada si el registro no tuvo fusiones', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ data: [] })))
    const { container } = render(wrap(<MergeHistory entity="client" recordId="C1" canUndo />))
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('lista lo que se movió y pide confirmación antes de deshacer', async () => {
    const fetchMock = vi.fn(async (...[, init]: [string, RequestInit?]) => (init?.method === 'POST' ? json({ data: { ...LOG, undone: true } }) : json({ data: [LOG] })))
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    render(wrap(<MergeHistory entity="client" recordId="C1" canUndo />))

    expect(await screen.findByText(/Se fusionó «Ana Ruiz» en esta ficha/)).toBeInTheDocument()
    expect(screen.getByText(/Se movió: 2 vínculos con pacientes, 1 citas/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sí, deshacer' }))

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith('/merges/M1/undo') && init?.method === 'POST')).toBe(true))
  })

  it('quien no puede fusionar no ve el historial', () => {
    const fetchMock = vi.fn(async () => json({ data: [LOG] }))
    vi.stubGlobal('fetch', fetchMock)
    const { container } = render(wrap(<MergeHistory entity="client" recordId="C1" canUndo={false} />))
    expect(container).toBeEmptyDOMElement()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
