import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { ServicesPanel } from './ServicesPanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const problem = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify({ title: 'Error', status, ...body }), { status, headers: { 'Content-Type': 'application/problem+json' } })

const SERVICES = [
  { id: 'S1', name: 'Consulta general', duration_minutes: 30, buffer_minutes: 5, resource_type: 'consulting_room', resource_type_label: 'Consultorio', is_active: true, lock_version: 2 },
  { id: 'S2', name: 'Baño y peluquería', duration_minutes: 60, buffer_minutes: 0, resource_type: null, resource_type_label: null, is_active: false, lock_version: 0 },
]
const TYPES = { area_kinds: [], resource_types: [{ value: 'consulting_room', label: 'Consultorio' }, { value: 'operating_room', label: 'Quirófano' }] }

function setup(permissions: string[], onWrite?: (method: string, body: Record<string, unknown>) => Response) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (method !== 'GET') return onWrite?.(method, JSON.parse(String(init?.body))) ?? json({ data: SERVICES[0] }, method === 'POST' ? 201 : 200)
    if (url.includes('/facility-types')) return json({ data: TYPES })
    if (url.includes('/scheduling/services')) return json({ data: SERVICES })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ServicesPanel />
    </QueryClientProvider>,
  )
  return fetchMock
}

const writes = (mock: ReturnType<typeof setup>, method: string) => mock.mock.calls.filter(([, init]) => init?.method === method)
const bodyOf = (call: [string, RequestInit?]) => JSON.parse(String(call[1]?.body))

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('ServicesPanel', () => {
  it('lista duración, preparación, espacio y estado; con servicios inactivos incluidos', async () => {
    const mock = setup(['scheduling.service.manage'])

    expect(await screen.findByText('Consulta general')).toBeInTheDocument()
    expect(screen.getByText(/30 min/)).toBeInTheDocument()
    expect(screen.getByText(/\+ 5 de preparación/)).toBeInTheDocument()
    expect(screen.getByText('Consultorio')).toBeInTheDocument()
    expect(screen.getByText('Inactivo')).toBeInTheDocument()
    expect(mock.mock.calls.some(([url]) => String(url).includes('/scheduling/services?all=1'))).toBe(true)
  })

  it('crea un servicio y envía duración, preparación y espacio', async () => {
    const mock = setup(['scheduling.service.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo servicio' }))
    const form = await screen.findByRole('form', { name: 'Nuevo servicio' })
    await user.type(within(form).getByLabelText('Nombre'), 'Ecografía abdominal')
    await user.click(within(form).getByRole('combobox', { name: 'Espacio que ocupa' }))
    await user.click(await screen.findByRole('option', { name: 'Quirófano' }))
    await user.clear(within(form).getByLabelText('Duración (minutos)'))
    await user.type(within(form).getByLabelText('Duración (minutos)'), '45')
    await user.clear(within(form).getByLabelText('Preparación después (minutos)'))
    await user.type(within(form).getByLabelText('Preparación después (minutos)'), '10')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(bodyOf(writes(mock, 'POST')[0] as [string, RequestInit])).toEqual({ name: 'Ecografía abdominal', duration_minutes: 45, buffer_minutes: 10, resource_type: 'operating_room' })
  })

  it('no deja guardar una duración fuera de rango', async () => {
    setup(['scheduling.service.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo servicio' }))
    const form = await screen.findByRole('form', { name: 'Nuevo servicio' })
    await user.type(within(form).getByLabelText('Nombre'), 'Control')
    await user.clear(within(form).getByLabelText('Duración (minutos)'))
    await user.type(within(form).getByLabelText('Duración (minutos)'), '2')

    expect(within(form).getByRole('button', { name: 'Guardar' })).toBeDisabled()
  })

  it('edita un servicio con su versión y permite desactivarlo', async () => {
    const mock = setup(['scheduling.service.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Editar Consulta general' }))
    const form = await screen.findByRole('form', { name: 'Editar servicio Consulta general' })
    await user.click(within(form).getByRole('checkbox', { name: 'Servicio activo' }))
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    const call = writes(mock, 'PUT')[0] as [string, RequestInit]
    expect(String(call[0])).toContain('/scheduling/services/S1')
    expect(bodyOf(call)).toMatchObject({ name: 'Consulta general', duration_minutes: 30, buffer_minutes: 5, resource_type: 'consulting_room', is_active: false, lock_version: 2 })
  })

  it('un nombre repetido se explica bajo el campo', async () => {
    setup(['scheduling.service.manage'], () => problem(422, { errors: { name: ['Ya existe un servicio con ese nombre.'] } }))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo servicio' }))
    const form = await screen.findByRole('form', { name: 'Nuevo servicio' })
    await user.type(within(form).getByLabelText('Nombre'), 'Consulta general')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await within(form).findByText('Ya existe un servicio con ese nombre.')).toBeInTheDocument()
  })

  it('quien no administra servicios no ve acciones', async () => {
    setup([])

    expect(await screen.findByText('Consulta general')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nuevo servicio' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Editar/ })).not.toBeInTheDocument()
  })
})
