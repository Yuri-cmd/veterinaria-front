import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { ClientsPage } from './ClientsPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const problem = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify({ title: 'Error', status, ...body }), { status, headers: { 'Content-Type': 'application/problem+json' } })

const SUMMARY = {
  id: 'C1', kind: 'person', full_name: 'José Pérez', trade_name: null, document_type: 'dni', document_number: '45678912', status: 'active',
  primary_phone: '+51987654321', primary_email: 'jose@correo.test',
}
const DETAIL = {
  ...SUMMARY, preferred_channel: 'whatsapp', preferred_schedule: 'en las tardes', operational_opt_in: true, marketing_opt_in: false, marketing_opt_in_at: null,
  contacts: [{ id: 'K1', type: 'phone', value: '+51987654321', normalized_value: '+51987654321', is_primary: true, label: null }],
  addresses: [{ id: 'A1', line: 'Av. Los Olivos 123', ubigeo_code: '150000', reference: null, is_primary: true, label: null }],
  lock_version: 3,
}
const CANDIDATE = { id: 'C9', full_name: 'Jose Perez', document_type: 'dni', document_number: '45678912', status: 'active', reasons: ['document', 'name'] }

const HISTORY = {
  pets: [
    { patient_id: 'P1', name: 'Max', code: 'PAC-000001', species: 'dog', status: 'active', relationship: 'owner', is_primary: true, link_status: 'active' },
    { patient_id: 'P2', name: 'Luna', code: 'PAC-000002', species: 'cat', status: 'active', relationship: 'family', is_primary: false, link_status: 'ended' },
  ],
  appointments: [{ id: 'A1', code: 'CIT-2027-000001', starts_at: '2027-02-01T15:00:00Z', status: 'confirmed', status_label: 'Confirmada', patient: 'Max', service: 'Consulta general' }],
  communications: [{ id: 'M1', template: 'appointment_reminder', channel: 'email', status: 'suppressed', status_label: 'No se envió', reason: 'Sin correo registrado', is_manual: false, at: '2027-01-31T15:00:00Z' }],
  privacy_requests: [{ id: 'S1', code: 'SOL-2027-000001', type_label: 'Acceso: saber qué datos tenemos', status: 'received', status_label: 'Recibida', due_on: '2027-02-10', overdue: true }],
  consents: {
    current: { operational_opt_in: true, marketing_opt_in: true, marketing_opt_in_at: '2027-01-20T12:00:00Z', preferred_channel: 'whatsapp' },
    changes: [{ at: '2027-01-20 12:00:00.000000', by: 'Recepción', changes: [{ field: 'marketing_opt_in', label: 'Promociones y novedades', from: false, to: true }] }],
  },
}

interface Overrides {
  onPost?: (url: string, body: Record<string, unknown>) => Response
  onPut?: (body: Record<string, unknown>) => Response
  duplicates?: unknown[]
  history?: unknown
}

function setup(permissions: string[], overrides: Overrides = {}, route = '/') {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (method === 'POST' && url.endsWith('/clients/duplicate-check')) return json({ data: overrides.duplicates ?? [] })
    if (method === 'POST') return overrides.onPost?.(url, JSON.parse(String(init?.body))) ?? json({ data: DETAIL }, 201)
    if (method === 'PUT') return overrides.onPut?.(JSON.parse(String(init?.body))) ?? json({ data: DETAIL })
    if (url.includes('/catalogs/document_type')) return json({ data: [{ code: 'dni', name: 'DNI' }, { code: 'ce', name: 'Carné de extranjería' }, { code: 'ruc', name: 'RUC' }] })
    if (url.includes('/catalogs/species')) return json({ data: [{ code: 'dog', name: 'Perro' }, { code: 'cat', name: 'Gato' }] })
    if (url.endsWith('/ubigeo')) return json({ data: [{ code: '150000', name: 'Lima' }] })
    if (/\/clients\/C1\/history$/.test(url)) return json({ data: overrides.history ?? HISTORY })
    if (/\/clients\/C1$/.test(url)) return json({ data: DETAIL })
    if (url.includes('/clients?')) return json({ data: [SUMMARY], links: { next: null, prev: null } })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[route]}>
        <ClientsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return fetchMock
}

const callsTo = (mock: ReturnType<typeof setup>, method: string) => mock.mock.calls.filter(([url, init]) => init?.method === method && !String(url).endsWith('/duplicate-check'))
const bodyOf = (call: [string, RequestInit?]) => JSON.parse(String(call[1]?.body))

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('ClientsPage', () => {
  it('quien solo consulta ve la lista y la ficha, sin acciones', async () => {
    setup(['clients.client.view'])
    const user = userEvent.setup()

    expect(await screen.findByText('José Pérez')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nuevo cliente' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ver ficha de José Pérez' }))

    const detail = await screen.findByRole('region', { name: 'Detalle de José Pérez' })
    expect(within(detail).getByText('Av. Los Olivos 123')).toBeInTheDocument()
    expect(within(detail).queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
    expect(within(detail).queryByRole('button', { name: 'Desactivar' })).not.toBeInTheDocument()
  })

  it('busca con una pequeña espera y manda el texto al servidor', async () => {
    const mock = setup(['clients.client.view'])
    const user = userEvent.setup()
    await screen.findByText('José Pérez')

    await user.type(screen.getByRole('searchbox', { name: 'Buscar cliente' }), 'jose perez')

    await waitFor(() => expect(mock.mock.calls.some(([url]) => String(url).includes('q=jose+perez'))).toBe(true))
  })

  it('da de alta a un cliente en tres pasos y abre su ficha', async () => {
    const mock = setup(['clients.client.view', 'clients.client.create'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Nuevo cliente' }))

    await user.type(screen.getByLabelText('Nombre completo'), 'María López')
    await user.type(screen.getByLabelText('Número de documento'), '45678912')
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await user.type(screen.getByLabelText('Teléfono 1'), '987654321')
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await user.click(screen.getByRole('button', { name: 'Registrar cliente' }))

    await waitFor(() => expect(callsTo(mock, 'POST')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST')[0] as [string, RequestInit])).toMatchObject({
      kind: 'person', full_name: 'María López', document_type: 'dni', document_number: '45678912',
      contacts: [{ type: 'phone', value: '987654321', is_primary: true }], operational_opt_in: true, marketing_opt_in: false,
    })
    expect(await screen.findByRole('region', { name: 'Detalle de José Pérez' })).toBeInTheDocument()
  })

  it('avisa de clientes parecidos y permite crear de todos modos', async () => {
    let attempts = 0
    const mock = setup(['clients.client.view', 'clients.client.create'], {
      onPost: () => {
        attempts += 1
        return attempts === 1 ? problem(409, { detail: 'Posibles duplicados.', code: 'possible_duplicates', candidates: [CANDIDATE] }) : json({ data: DETAIL }, 201)
      },
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Nuevo cliente' }))
    await user.type(screen.getByLabelText('Nombre completo'), 'Jose Perez')
    await user.type(screen.getByLabelText('Número de documento'), '45678912')
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await user.click(screen.getByRole('button', { name: 'Registrar cliente' }))

    expect(await screen.findByText('Este cliente se parece a uno ya registrado.')).toBeInTheDocument()
    expect(screen.getByText(/mismo documento, mismo nombre/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Es otro cliente, crear de todos modos' }))

    await waitFor(() => expect(callsTo(mock, 'POST')).toHaveLength(2))
    expect(bodyOf(callsTo(mock, 'POST')[1] as [string, RequestInit])).toMatchObject({ acknowledge_duplicates: true })
  })

  it('muestra el aviso de parecidos mientras se escribe', async () => {
    setup(['clients.client.view', 'clients.client.create'], { duplicates: [CANDIDATE] })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Nuevo cliente' }))
    await user.type(screen.getByLabelText('Nombre completo'), 'Jose Perez')

    expect(await screen.findByText('Ya hay clientes parecidos. Revisa antes de crear uno nuevo:')).toBeInTheDocument()
  })

  it('edita con la versión y desactiva desde la ficha', async () => {
    const mock = setup(['clients.client.view', 'clients.client.update'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Ver ficha de José Pérez' }))
    await user.click(await screen.findByRole('button', { name: 'Desactivar' }))

    await waitFor(() => expect(callsTo(mock, 'PUT')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'PUT')[0] as [string, RequestInit])).toEqual({ status: 'inactive', lock_version: 3 })
  })

  it('un conflicto de versión al editar avisa y no pierde la pantalla', async () => {
    setup(['clients.client.view', 'clients.client.update'], { onPut: () => problem(409, { detail: 'stale', code: 'stale_record' }) })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Ver ficha de José Pérez' }))
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.click(await screen.findByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText(/Otra persona cambió este cliente/)).toBeInTheDocument()
  })

  it('cada tipo conserva su documento al alternar entre persona y empresa', async () => {
    setup(['clients.client.view', 'clients.client.create'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Nuevo cliente' }))
    await user.type(screen.getByLabelText('Número de documento'), '45678912')

    await user.click(screen.getByRole('radio', { name: 'Empresa' }))
    expect(screen.getByLabelText('RUC')).toHaveValue('')
    await user.type(screen.getByLabelText('RUC'), '20123456786')

    await user.click(screen.getByRole('radio', { name: 'Persona' }))
    expect(screen.getByLabelText('Número de documento')).toHaveValue('45678912')
    await user.click(screen.getByRole('radio', { name: 'Empresa' }))
    expect(screen.getByLabelText('RUC')).toHaveValue('20123456786')
  })

  it('el formulario se abre en una ventana modal y Escape la cierra', async () => {
    setup(['clients.client.view', 'clients.client.create'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Nuevo cliente' }))

    expect(screen.getByRole('dialog', { name: 'Nuevo cliente' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('abre la ficha directamente cuando llega desde el buscador global (?ficha=ID)', async () => {
    setup(['clients.client.view'], {}, '/clientes?ficha=C1')

    expect(await screen.findByRole('dialog', { name: 'Ficha de José Pérez' })).toBeInTheDocument()
  })

  it('el historial reúne mascotas, citas, avisos y consentimientos', async () => {
    setup(['clients.client.view'], {}, '/clientes?ficha=C1')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: 'Historial' }))

    const pets = await screen.findByRole('list', { name: 'Mascotas del cliente' })
    expect(within(pets).getByRole('link', { name: 'Max' })).toHaveAttribute('href', '/pacientes?ficha=P1')
    expect(await within(pets).findByText(/PAC-000001 · Perro/)).toBeInTheDocument()
    expect(within(pets).getByText('Terminada')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Citas del cliente' })).getByText('Confirmada')).toBeInTheDocument()
    const messages = screen.getByRole('list', { name: 'Avisos al cliente' })
    expect(within(messages).getByText('Recordatorio de cita')).toBeInTheDocument()
    expect(within(messages).getByText(/Sin correo registrado/)).toBeInTheDocument()
    const requests = screen.getByRole('list', { name: 'Solicitudes de datos del cliente' })
    expect(within(requests).getByRole('link', { name: 'SOL-2027-000001' })).toHaveAttribute('href', '/privacidad?solicitud=S1')
    expect(within(requests).getByText('Vencida')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Cambios de consentimiento' })).getByText('Promociones y novedades: No → Sí')).toBeInTheDocument()
  })

  it('oculta mascotas y citas cuando quien consulta no tiene ese permiso', async () => {
    setup(['clients.client.view'], { history: { ...HISTORY, pets: null, appointments: null, privacy_requests: null } }, '/clientes?ficha=C1')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: 'Historial' }))

    expect(await screen.findByRole('region', { name: 'Consentimientos' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Mascotas' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Citas recientes' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Solicitudes de datos personales' })).not.toBeInTheDocument()
  })
})
