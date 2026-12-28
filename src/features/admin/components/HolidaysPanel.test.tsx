import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { HolidaysPanel } from './HolidaysPanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const HOLIDAYS = [
  { id: null, date: '2026-12-25', name: 'Navidad', branch_id: null, national: true },
  { id: 'H1', date: '2026-12-30', name: 'Aniversario de la clínica', branch_id: null, national: false },
  { id: 'H2', date: '2026-12-31', name: 'Cierre de la sede norte', branch_id: 'B-NORTE', national: false },
]

function setup(permissions: string[]) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (method === 'POST') return json({ data: HOLIDAYS[1] }, 201)
    if (method === 'DELETE') return new Response(null, { status: 204 })
    if (url.endsWith('/branches')) return json({ data: [{ id: 'B-NORTE', name: 'Sede Norte', code: 'NORTE', address: null, status: 'active' }] })
    if (url.includes('/holidays')) return json({ data: HOLIDAYS })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <HolidaysPanel />
    </QueryClientProvider>,
  )
  return fetchMock
}

const callsTo = (mock: ReturnType<typeof setup>, method: string) => mock.mock.calls.filter(([, init]) => init?.method === method)

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('HolidaysPanel', () => {
  it('muestra feriados nacionales y propios con su alcance, sin formulario para quien solo consulta', async () => {
    setup(['admin.branches.view'])

    expect(await screen.findByText('Navidad')).toBeInTheDocument()
    expect(screen.getByText('Nacional')).toBeInTheDocument()
    expect(screen.getByText('Toda la clínica')).toBeInTheDocument()
    expect(await screen.findByText('Sede Norte')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Nuevo día no laborable' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Quitar/ })).not.toBeInTheDocument()
  })

  it('agrega un día no laborable para toda la clínica', async () => {
    const mock = setup(['admin.branches.view', 'admin.branches.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo día no laborable' }))
    const form = await screen.findByRole('form', { name: 'Nuevo día no laborable' })
    await user.type(within(form).getByLabelText('Fecha'), '2026-12-24')
    await user.type(within(form).getByLabelText('Nombre'), 'Nochebuena')
    await user.click(within(form).getByRole('button', { name: 'Agregar' }))

    const [url, init] = callsTo(mock, 'POST')[0]!
    expect(url).toContain('/holidays')
    expect(JSON.parse(String(init?.body))).toEqual({ date: '2026-12-24', name: 'Nochebuena', branch_id: null })
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Nuevo día no laborable' })).not.toBeInTheDocument())
  })

  it('quitar pide confirmación y los nacionales no se pueden quitar', async () => {
    const mock = setup(['admin.branches.view', 'admin.branches.manage'])
    const user = userEvent.setup()

    await screen.findByText('Navidad')
    expect(screen.queryByRole('button', { name: 'Quitar Navidad' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Quitar Aniversario de la clínica' }))
    expect(callsTo(mock, 'DELETE')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    expect(callsTo(mock, 'DELETE')[0]![0]).toContain('/holidays/H1')
  })
})
