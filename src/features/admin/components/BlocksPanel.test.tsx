import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { BlocksPanel } from './BlocksPanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const problem = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify({ title: 'Error', status, ...body }), { status, headers: { 'Content-Type': 'application/problem+json' } })

const BLOCKS = [
  { id: 'B1', resource: { id: 'R1', name: 'Consultorio 1' }, starts_on: '2027-03-03', starts_time: '09:00', ends_on: '2027-03-03', ends_time: '12:00', reason: 'Mantenimiento del aire', status: 'active', is_current: true, lock_version: 3 },
  { id: 'B2', resource: { id: 'R2', name: 'Quirófano' }, starts_on: '2027-04-01', starts_time: '08:00', ends_on: '2027-04-02', ends_time: '18:00', reason: 'Limpieza profunda', status: 'active', is_current: false, lock_version: 0 },
  { id: 'B3', resource: { id: 'R1', name: 'Consultorio 1' }, starts_on: '2027-02-01', starts_time: '08:00', ends_on: '2027-02-01', ends_time: '10:00', reason: 'Prueba', status: 'cancelled', is_current: false, lock_version: 1 },
]
const RESOURCES = [{ id: 'R1', name: 'Consultorio 1', type: 'consulting_room', type_label: 'Consultorio' }, { id: 'R2', name: 'Quirófano', type: 'operating_room', type_label: 'Quirófano' }]

function setup(permissions: string[], onWrite?: (url: string, body: Record<string, unknown>) => Response, blocks: unknown[] = BLOCKS) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (method !== 'GET') return onWrite?.(url, JSON.parse(String(init?.body))) ?? json({ data: BLOCKS[0] }, method === 'POST' && !url.includes('/remove') ? 201 : 200)
    if (url.includes('/scheduling/resource-blocks')) return json({ data: url.includes('history=1') ? blocks : blocks.filter((block) => (block as { status: string }).status === 'active') })
    if (url.includes('/scheduling/resources')) return json({ data: RESOURCES })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BlocksPanel />
    </QueryClientProvider>,
  )
  return fetchMock
}

const writes = (mock: ReturnType<typeof setup>) => mock.mock.calls.filter(([, init]) => init?.method === 'POST')
const bodyOf = (call: [string, RequestInit?]) => JSON.parse(String(call[1]?.body))

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('BlocksPanel', () => {
  it('lista los bloqueos vigentes con su recurso, tramo, motivo y estado; los quitados no salen', async () => {
    setup(['scheduling.resource_block.manage'])

    expect(await screen.findByText('Mantenimiento del aire')).toBeInTheDocument()
    expect(screen.getByText('Limpieza profunda')).toBeInTheDocument()
    expect(screen.getByText('En curso')).toBeInTheDocument()
    expect(screen.getByText('Programado')).toBeInTheDocument()
    expect(screen.queryByText('Prueba')).not.toBeInTheDocument()
  })

  it('con «ver también los quitados» pide el historial y marca los quitados', async () => {
    const mock = setup(['scheduling.resource_block.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('checkbox', { name: 'Ver también los bloqueos quitados' }))

    expect(await screen.findByText('Quitado')).toBeInTheDocument()
    expect(mock.mock.calls.some(([url]) => String(url).includes('resource-blocks?history=1'))).toBe(true)
    // Un bloqueo quitado ya no ofrece «Quitar».
    expect(screen.getAllByRole('button', { name: /Quitar el bloqueo/ })).toHaveLength(2)
  })

  it('bloquea un recurso: envía el recurso, el tramo y el motivo', async () => {
    const mock = setup(['scheduling.resource_block.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo bloqueo' }))
    const form = await screen.findByRole('form', { name: 'Nuevo bloqueo' })
    expect(within(form).getByRole('button', { name: 'Bloquear' })).toBeDisabled()
    await user.click(within(form).getByRole('combobox', { name: 'Recurso' }))
    await user.click(await screen.findByRole('option', { name: /Quirófano/ }))
    await user.type(within(form).getByLabelText('Motivo'), 'Equipo averiado')
    await user.click(within(form).getByRole('button', { name: 'Bloquear' }))

    const body = bodyOf(writes(mock)[0] as [string, RequestInit])
    expect(body).toMatchObject({ resource_id: 'R2', starts_time: '09:00', ends_time: '18:00', reason: 'Equipo averiado' })
    expect(body.starts_on).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('un tramo inválido se explica bajo su campo y el formulario sigue abierto', async () => {
    setup(['scheduling.resource_block.manage'], () => problem(422, { errors: { ends_time: ['El fin debe ser después del inicio.'] } }))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo bloqueo' }))
    const form = await screen.findByRole('form', { name: 'Nuevo bloqueo' })
    await user.click(within(form).getByRole('combobox', { name: 'Recurso' }))
    await user.click(await screen.findByRole('option', { name: /Consultorio 1/ }))
    await user.type(within(form).getByLabelText('Motivo'), 'Limpieza')
    await user.click(within(form).getByRole('button', { name: 'Bloquear' }))

    expect(await within(form).findByText('El fin debe ser después del inicio.')).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'Nuevo bloqueo' })).toBeInTheDocument()
  })

  it('quitar un bloqueo envía la versión que se vio', async () => {
    const mock = setup(['scheduling.resource_block.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Quitar el bloqueo de Consultorio 1' }))

    const call = writes(mock)[0] as [string, RequestInit]
    expect(String(call[0])).toContain('/scheduling/resource-blocks/B1/remove')
    expect(bodyOf(call)).toEqual({ lock_version: 3 })
  })

  it('quien solo consulta ve la lista sin acciones', async () => {
    setup(['scheduling.appointment.view'])

    expect(await screen.findByText('Mantenimiento del aire')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nuevo bloqueo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Quitar el bloqueo/ })).not.toBeInTheDocument()
  })

  it('sin bloqueos lo dice con claridad', async () => {
    setup(['scheduling.resource_block.manage'], undefined, [])
    expect(await screen.findByText(/No hay bloqueos/)).toBeInTheDocument()
  })
})
