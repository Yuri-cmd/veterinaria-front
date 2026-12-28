import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import type { Patient } from '../api'
import { PatientDetail } from './PatientDetail'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const TITULAR = {
  client_id: 'C1', full_name: 'José Pérez', is_primary: true, relationship: 'owner', can_pick_up: true, can_receive_info: true, can_receive_results: true, can_authorize_procedures: true,
  evidence: null, starts_at: null, ends_at: null, ended_at: null, status: 'active', granted_at: null,
}
const ROSA = {
  client_id: 'C2', full_name: 'Rosa Vega', is_primary: false, relationship: 'family', can_pick_up: true, can_receive_info: false, can_receive_results: false, can_authorize_procedures: false,
  evidence: 'Firmó el formato', starts_at: null, ends_at: '2027-03-01', ended_at: null, status: 'active', granted_at: '2027-01-10T10:00:00Z',
}
const VENCIDA = { ...ROSA, client_id: 'C3', full_name: 'Luis Soto', evidence: 'Verbal', ends_at: '2027-01-02', status: 'ended' }

const patientWith = (owners: unknown[], status = 'active') =>
  ({
    id: 'P1', code: 'PAC-000001', name: 'Max', species: 'dog', breed: null, sex: null, age: '3 años', status, microchip: null, tattoo: null, color: null, notes: null,
    reproductive_status: null, birth_date: null, birth_precision: 'unknown', birth_estimated: false, death: null, owners, weights: [], lock_version: 4,
  }) as unknown as Patient

function setup(permissions: string[], owners: unknown[] = [TITULAR, ROSA, VENCIDA], status = 'active') {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (url.includes('/catalogs/')) return json({ data: [{ code: 'dog', name: 'Perro' }] })
    if (url.endsWith('/alerts') || url.endsWith('/verifications')) return json({ data: [] })
    if (url.includes('/clients?')) return json({ data: [{ id: 'C9', full_name: 'Ana Torres', document_number: '70123456', primary_phone: '955111222' }] })
    if (method !== 'GET') return json({ data: ROSA }, method === 'POST' && !url.endsWith('/end') ? 201 : 200)
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PatientDetail patient={patientWith(owners, status)} onEdit={() => undefined} onMerge={() => undefined} onClose={() => undefined} />
    </QueryClientProvider>,
  )
  return fetchMock
}

const writes = (mock: ReturnType<typeof setup>, method: string, part: string) => mock.mock.calls.filter(([url, init]) => init?.method === method && String(url).includes(part))
const bodyOf = (call: [string, RequestInit?]) => JSON.parse(String(call[1]?.body))

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

const open = async () => {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('tab', { name: 'Responsables' }))
  return user
}

describe('Responsables y autorizaciones', () => {
  it('muestra al titular principal y a cada responsable con su alcance, vigencia y respaldo', async () => {
    setup(['patients.patient.view'])
    await open()

    const panel = await screen.findByRole('region', { name: 'Responsables y autorizaciones' })
    expect(within(panel).getByText('Titular principal')).toBeInTheDocument()
    expect(within(panel).getByText('Rosa Vega')).toBeInTheDocument()
    expect(within(panel).getAllByText('Recoger al paciente').length).toBeGreaterThan(0)
    expect(within(panel).queryByText('Recibir información')).not.toBeInTheDocument()
    expect(within(panel).getByText(/Hasta el .*2027 · Respaldo: Firmó el formato/)).toBeInTheDocument()
    expect(within(panel).getByText('Terminada')).toBeInTheDocument()
  })

  it('quien solo consulta no ve acciones para cambiar autorizaciones', async () => {
    setup(['patients.patient.view'])
    await open()

    const panel = await screen.findByRole('region', { name: 'Responsables y autorizaciones' })
    expect(within(panel).queryByRole('button', { name: /Agregar responsable/ })).not.toBeInTheDocument()
    expect(within(panel).queryByRole('button', { name: /Editar a Rosa Vega/ })).not.toBeInTheDocument()
  })

  it('agregar un responsable pide persona, al menos una autorización y el respaldo', async () => {
    const mock = setup(['patients.patient.view', 'patients.patient.update'], [TITULAR])
    const user = await open()

    await user.click(await screen.findByRole('button', { name: '+ Agregar responsable' }))
    const form = await screen.findByRole('form', { name: 'Agregar responsable' })
    await user.click(within(form).getByRole('button', { name: 'Agregar responsable' }))
    expect(await within(form).findByText('Elige a la persona.')).toBeInTheDocument()
    expect(within(form).getByText('Elige al menos una autorización.')).toBeInTheDocument()
    expect(within(form).getByText('Indica con qué se respalda la autorización.')).toBeInTheDocument()
    expect(writes(mock, 'POST', '/guardians')).toHaveLength(0)

    await user.type(within(form).getByRole('searchbox'), 'Ana')
    await user.click(await within(form).findByRole('button', { name: /Ana Torres/ }))
    await user.click(within(form).getByRole('checkbox', { name: 'Recoger al paciente' }))
    await user.click(within(form).getByRole('checkbox', { name: 'Recibir resultados' }))
    await user.type(within(form).getByRole('textbox', { name: /¿Con qué se respalda\?/ }), 'Firmó el formato')
    await user.click(within(form).getByRole('button', { name: 'Agregar responsable' }))

    await waitFor(() => expect(writes(mock, 'POST', '/patients/P1/guardians')).toHaveLength(1))
    expect(bodyOf(writes(mock, 'POST', '/patients/P1/guardians')[0] as [string, RequestInit])).toMatchObject({
      client_id: 'C9', relationship: 'family', can_pick_up: true, can_receive_results: true, can_receive_info: false, can_authorize_procedures: false, evidence: 'Firmó el formato', starts_at: null, ends_at: null,
    })
  })

  it('editar manda los cambios sin pedir otra vez a la persona', async () => {
    const mock = setup(['patients.patient.view', 'patients.patient.update'])
    const user = await open()

    await user.click(await screen.findByRole('button', { name: 'Editar a Rosa Vega' }))
    const form = await screen.findByRole('form', { name: 'Editar la autorización de Rosa Vega' })
    await user.click(within(form).getByRole('checkbox', { name: 'Recibir información' }))
    await user.click(within(form).getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(writes(mock, 'PUT', '/patients/P1/guardians/C2')).toHaveLength(1))
    expect(bodyOf(writes(mock, 'PUT', '/patients/P1/guardians/C2')[0] as [string, RequestInit])).toMatchObject({ can_pick_up: true, can_receive_info: true, evidence: 'Firmó el formato', ends_at: '2027-03-01' })
  })

  it('terminar pide confirmación y la termina de inmediato; una terminada ofrece renovar, no terminar', async () => {
    const mock = setup(['patients.patient.view', 'patients.patient.update'])
    const user = await open()

    expect(screen.getByRole('button', { name: 'Renovar a Luis Soto' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Terminar la autorización de Luis Soto/ })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Terminar la autorización de Rosa Vega' }))
    expect(writes(mock, 'POST', '/end')).toHaveLength(0)
    await user.click(await screen.findByRole('button', { name: 'Sí, terminar' }))

    await waitFor(() => expect(writes(mock, 'POST', '/patients/P1/guardians/C2/end')).toHaveLength(1))
  })

  it('un paciente fallecido no admite cambios', async () => {
    setup(['patients.patient.view', 'patients.patient.update'], [TITULAR, ROSA], 'deceased')
    await open()

    const panel = await screen.findByRole('region', { name: 'Responsables y autorizaciones' })
    expect(within(panel).queryByRole('button', { name: /Agregar responsable/ })).not.toBeInTheDocument()
  })

  it('sin responsables lo explica', async () => {
    setup(['patients.patient.view'], [TITULAR])
    await open()

    expect(await screen.findByText('Nadie más tiene autorizaciones sobre este paciente.')).toBeInTheDocument()
  })
})
