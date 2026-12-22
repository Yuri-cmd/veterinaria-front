import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { BranchesPanel } from './BranchesPanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const problem = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify({ title: 'Error', status, ...body }), { status, headers: { 'Content-Type': 'application/problem+json' } })

const AREA = { id: 'A1', lock_version: 3, name: 'Consultorios', code: 'CONS', kind: 'consultation', kind_label: 'Consulta', is_active: true }
const RESOURCE = {
  id: 'R1', lock_version: 1, area_id: 'A1', name: 'Consultorio 1', code: 'C1', type: 'consulting_room', type_label: 'Consultorio',
  capacity: 1, is_exclusive: true, is_active: true,
}

interface Overrides {
  onPost?: (url: string) => Response
  onPut?: (url: string) => Response
}

function setup(permissions: string[], overrides: Overrides = {}) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (method === 'POST') return overrides.onPost?.(url) ?? json({ data: AREA }, 201)
    if (method === 'PUT') return overrides.onPut?.(url) ?? json({ data: AREA })
    if (url.endsWith('/branches')) return json({ data: [{ id: 'B1', name: 'Sede Central', code: 'CENTRAL', address: null, status: 'active' }] })
    if (url.endsWith('/facility-types')) {
      return json({
        data: {
          area_kinds: [{ value: 'consultation', label: 'Consulta' }, { value: 'surgery', label: 'Cirugía' }],
          resource_types: [{ value: 'consulting_room', label: 'Consultorio' }],
        },
      })
    }
    if (url.includes('/areas')) return json({ data: [AREA] })
    if (url.includes('/resources')) return json({ data: [RESOURCE] })
    if (url.includes('/hours')) return json({ data: [{ weekday: 1, opens_at: '09:00', closes_at: '20:00' }] })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BranchesPanel />
    </QueryClientProvider>,
  )
  return fetchMock
}

const callsTo = (mock: ReturnType<typeof setup>, method: string) => mock.mock.calls.filter(([, init]) => init?.method === method)

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('BranchesPanel', () => {
  it('quien solo consulta ve áreas, recursos y horario sin botones de edición', async () => {
    setup(['admin.branches.view'])

    expect(await screen.findByText('Consultorios')).toBeInTheDocument()
    expect(screen.getByText('Consultorio 1')).toBeInTheDocument()
    expect(screen.getByText(/09:00 – 20:00/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nueva área' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Editar/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Guardar horario' })).not.toBeInTheDocument()
  })

  it('crea un área con el código en mayúsculas', async () => {
    const mock = setup(['admin.branches.view', 'admin.branches.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nueva área' }))
    const form = screen.getByRole('form', { name: 'Nueva área' })
    await user.type(within(form).getByLabelText('Nombre'), 'Cirugía general')
    await user.type(within(form).getByLabelText('Código'), 'cir-1')
    await user.click(within(form).getByRole('combobox', { name: /tipo de área/i }))
    await user.click(await screen.findByRole('option', { name: 'Cirugía' }))
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    const [url, init] = callsTo(mock, 'POST')[0]!
    expect(url).toContain('/branches/B1/areas')
    expect(JSON.parse(String(init?.body))).toEqual({ name: 'Cirugía general', code: 'CIR-1', kind: 'surgery' })
  })

  it('muestra el error de validación bajo el campo que lo causó', async () => {
    setup(['admin.branches.view', 'admin.branches.manage'], {
      onPost: () => problem(422, { detail: 'Datos inválidos', errors: { code: ['Ya existe ese código en esta sede.'] } }),
    })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nueva área' }))
    const form = screen.getByRole('form', { name: 'Nueva área' })
    await user.type(within(form).getByLabelText('Nombre'), 'Otra')
    await user.type(within(form).getByLabelText('Código'), 'CONS')
    await user.click(within(form).getByRole('combobox', { name: /tipo de área/i }))
    await user.click(await screen.findByRole('option', { name: 'Consulta' }))
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Ya existe ese código en esta sede.')).toBeInTheDocument()
  })

  it('al editar envía la versión vista y avisa si otra persona la cambió (409)', async () => {
    const mock = setup(['admin.branches.view', 'admin.branches.manage'], {
      onPut: () => problem(409, { detail: 'Registro desactualizado', code: 'stale_record' }),
    })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Editar área Consultorios' }))
    const form = screen.getByRole('form', { name: 'Editar área Consultorios' })
    await user.clear(within(form).getByLabelText('Nombre'))
    await user.type(within(form).getByLabelText('Nombre'), 'Consultorios nuevos')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    const [url, init] = callsTo(mock, 'PUT')[0]!
    expect(url).toContain('/areas/A1')
    expect(JSON.parse(String(init?.body))).toMatchObject({ name: 'Consultorios nuevos', lock_version: 3 })
    expect(await screen.findByText(/Otra persona cambió este registro/)).toBeInTheDocument()
  })

  it('el horario no se guarda si el cierre no es posterior a la apertura', async () => {
    setup(['admin.branches.view', 'admin.branches.manage'])
    const user = userEvent.setup()

    const closes = await screen.findByLabelText('Lunes: cierra')
    await user.clear(closes)
    await user.type(closes, '08:00')

    expect(screen.getByText(/la hora de cierre debe ser posterior/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar horario' })).toBeDisabled()
  })

  it('guarda el horario con los tramos agregados', async () => {
    const mock = setup(['admin.branches.view', 'admin.branches.manage'], { onPut: () => json({ data: [] }) })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Agregar tramo el martes' }))
    await user.click(screen.getByRole('button', { name: 'Guardar horario' }))

    const [url, init] = callsTo(mock, 'PUT')[0]!
    expect(url).toContain('/branches/B1/hours')
    expect(JSON.parse(String(init?.body))).toEqual({
      ranges: [
        { weekday: 1, opens_at: '09:00', closes_at: '20:00' },
        { weekday: 2, opens_at: '09:00', closes_at: '18:00' },
      ],
    })
  })
})
