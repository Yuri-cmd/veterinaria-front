import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { PatientsPage } from './PatientsPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const problem = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify({ title: 'Error', status, ...body }), { status, headers: { 'Content-Type': 'application/problem+json' } })

const SUMMARY = { id: 'P1', code: 'PAC-000001', name: 'Max', species: 'dog', breed: 'dog_labrador_retriever', sex: 'male', age: '3 años', status: 'active', microchip: '900123456789012', primary_owner: { id: 'C1', full_name: 'José Pérez' } }
const DETAIL = {
  ...SUMMARY, reproductive_status: null, birth_date: '2023-05-10', birth_precision: 'day', birth_estimated: false, color: 'Dorado', tattoo: null, notes: null, death: null,
  owners: [
    { client_id: 'C1', full_name: 'José Pérez', is_primary: true, relationship: 'owner', can_pick_up: true, can_receive_info: true, can_receive_results: true, can_authorize_procedures: true },
    { client_id: 'C2', full_name: 'Ana Torres', is_primary: false, relationship: 'caretaker', can_pick_up: true, can_receive_info: false, can_receive_results: false, can_authorize_procedures: false },
  ],
  weights: [{ id: 'W1', weight_kg: '12.500', measured_at: '2026-12-01T10:00:00Z', note: null }],
  lock_version: 4,
}
const DECEASED = { ...DETAIL, status: 'deceased', death: { deceased_at: '2026-12-20T15:30:00Z', type: 'euthanasia', cause: 'Insuficiencia renal', place: null } }
const item = (code: string, name: string) => ({ code, name })

interface Overrides {
  detail?: unknown
  noClients?: boolean
  onPost?: (url: string, body: Record<string, unknown>) => Response
}

function setup(permissions: string[], overrides: Overrides = {}) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (method === 'POST' && url.endsWith('/clients')) return overrides.onPost?.(url, JSON.parse(String(init?.body))) ?? json({ data: { id: 'C9', full_name: 'Yuri Nuevo' } }, 201)
    if (method === 'POST') return overrides.onPost?.(url, JSON.parse(String(init?.body))) ?? json({ data: DETAIL }, 201)
    if (url.includes('/catalogs/species')) return json({ data: [item('dog', 'Perro'), item('cat', 'Gato')] })
    if (url.includes('/catalogs/breed')) return json({ data: [item('dog_labrador_retriever', 'Labrador retriever')] })
    if (url.includes('/catalogs/sex')) return json({ data: [item('male', 'Macho'), item('female', 'Hembra')] })
    if (url.includes('/catalogs/reproductive_status')) return json({ data: [item('intact', 'Entero/a')] })
    if (url.includes('/clients?') && overrides.noClients) return json({ data: [] })
    if (url.includes('/clients?')) return json({ data: [{ id: 'C1', full_name: 'José Pérez', document_type: 'dni', document_number: '45678912', primary_phone: '+51987654321' }] })
    if (/\/patients\/P1$/.test(url)) return json({ data: overrides.detail ?? DETAIL })
    if (url.includes('/patients?')) return json({ data: [SUMMARY], links: { next: null, prev: null } })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <PatientsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return fetchMock
}

const callsTo = (mock: ReturnType<typeof setup>, method: string, part = '') =>
  mock.mock.calls.filter(([url, init]) => init?.method === method && String(url).includes(part))
const bodyOf = (call: [string, RequestInit?]) => JSON.parse(String(call[1]?.body))

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('PatientsPage', () => {
  it('quien solo consulta ve la lista y la ficha con titulares y permisos, sin acciones', async () => {
    setup(['patients.patient.view'])
    const user = userEvent.setup()

    expect(await screen.findByText('Max')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nuevo paciente' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ver ficha de Max' }))

    const detail = await screen.findByRole('region', { name: 'Detalle de Max' })
    expect(within(detail).getByText(/Ana Torres/)).toBeInTheDocument()
    expect(within(detail).getByText('recoge')).toBeInTheDocument()
    expect(within(detail).getByText(/12[.,]5 kg/)).toBeInTheDocument()
    expect(within(detail).queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
    expect(within(detail).queryByRole('button', { name: 'Registrar fallecimiento' })).not.toBeInTheDocument()
    expect(within(detail).queryByRole('form', { name: 'Registrar peso' })).not.toBeInTheDocument()
  })

  it('quien puede atender ve «Iniciar consulta» en la ficha; quien solo consulta, no', async () => {
    setup(['patients.patient.view', 'clinical.encounter.view', 'clinical.encounter.edit'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Ver ficha/ }))
    expect(await within(await screen.findByRole('region', { name: 'Detalle de Max' })).findByRole('button', { name: 'Iniciar consulta' })).toBeInTheDocument()
  })

  it('sin permiso de atender, la ficha no ofrece iniciar una consulta', async () => {
    setup(['patients.patient.view'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Ver ficha/ }))
    const detail = await screen.findByRole('region', { name: 'Detalle de Max' })
    expect(within(detail).queryByRole('button', { name: 'Iniciar consulta' })).not.toBeInTheDocument()
  })

  it('busca con una pequeña espera y manda el texto al servidor', async () => {
    const mock = setup(['patients.patient.view'])
    const user = userEvent.setup()
    await screen.findByText('Max')

    await user.type(screen.getByRole('searchbox', { name: 'Buscar paciente' }), 'peluchin')

    await waitFor(() => expect(mock.mock.calls.some(([url]) => String(url).includes('q=peluchin'))).toBe(true))
  })

  it('da de alta a un paciente en tres pasos eligiendo especie y titular', async () => {
    const mock = setup(['patients.patient.view', 'patients.patient.create'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))

    await user.type(screen.getByLabelText('Nombre'), 'Luna')
    await user.click(screen.getByRole('combobox', { name: 'Especie' }))
    await user.click(await screen.findByRole('option', { name: 'Perro' }))
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    await user.click(screen.getByRole('radio', { name: 'Solo el año' }))
    await user.type(screen.getByLabelText('Año de nacimiento'), '2021')
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    await user.type(screen.getByLabelText('Titular'), 'jose')
    await user.click(await screen.findByRole('button', { name: /José Pérez/ }))
    await user.click(screen.getByRole('button', { name: 'Registrar paciente' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/patients')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/patients')[0] as [string, RequestInit])).toMatchObject({
      name: 'Luna', species: 'dog', breed: null, birth_date: '2021-01-01', birth_precision: 'year',
      owners: [{ client_id: 'C1', is_primary: true, relationship: 'owner' }],
    })
    expect(await screen.findByRole('region', { name: 'Detalle de Max' })).toBeInTheDocument()
  })

  it('no deja avanzar sin nombre, especie o titular', async () => {
    setup(['patients.patient.view', 'patients.patient.create'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))

    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled()
  })

  it('registra un peso desde la ficha', async () => {
    const mock = setup(['patients.patient.view', 'patients.patient.update'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Ver ficha de Max' }))
    await user.click(await screen.findByRole('button', { name: 'Agregar peso' }))
    await user.type(await screen.findByLabelText('Peso (kg)'), '13,2')
    await user.click(screen.getByRole('button', { name: 'Guardar peso' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/weights')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/weights')[0] as [string, RequestInit])).toEqual({ weight_kg: 13.2, note: null })
  })

  it('registra el fallecimiento con la versión que vio la persona', async () => {
    const mock = setup(['patients.patient.view', 'patients.patient.update'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Ver ficha de Max' }))
    await user.click(await screen.findByRole('button', { name: 'Registrar fallecimiento' }))
    await user.type(screen.getByLabelText('Fecha y hora'), '2026-12-20T15:30')
    await user.type(screen.getByLabelText('Causa (opcional)'), 'Insuficiencia renal')
    await user.click(screen.getByRole('button', { name: 'Confirmar fallecimiento' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/death')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/death')[0] as [string, RequestInit])).toMatchObject({ lock_version: 4, death_type: 'natural', death_cause: 'Insuficiencia renal' })
  })

  it('un paciente fallecido no se edita y solo la dirección médica ve cómo revertirlo', async () => {
    const mock = setup(['patients.patient.view', 'patients.patient.update'], { detail: DECEASED })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Ver ficha de Max' }))

    const detail = await screen.findByRole('region', { name: 'Detalle de Max' })
    expect(within(detail).getByText(/No recibe citas, recetas ni recordatorios/)).toBeInTheDocument()
    expect(within(detail).queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
    expect(within(detail).queryByRole('button', { name: 'Revertir fallecimiento' })).not.toBeInTheDocument()
    expect(callsTo(mock, 'POST')).toHaveLength(0)
  })

  it('la dirección médica revierte el fallecimiento con un motivo', async () => {
    const mock = setup(['patients.patient.view', 'patients.patient.update', 'patients.patient.reverse_death'], { detail: DECEASED })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Ver ficha de Max' }))
    await user.click(await screen.findByRole('button', { name: 'Revertir fallecimiento' }))
    const submit = screen.getAllByRole('button', { name: 'Revertir fallecimiento' }).at(-1) as HTMLElement
    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('¿Por qué se revierte?'), 'Se registró al paciente equivocado.')
    await user.click(screen.getAllByRole('button', { name: 'Revertir fallecimiento' }).at(-1) as HTMLElement)

    await waitFor(() => expect(callsTo(mock, 'POST', '/reverse-death')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/reverse-death')[0] as [string, RequestInit])).toEqual({ reason: 'Se registró al paciente equivocado.', lock_version: 4 })
  })

  it('si el titular no existe, lo registra sin salir del alta y lo usa como titular', async () => {
    const mock = setup(['patients.patient.view', 'patients.patient.create', 'clients.client.create'], { noClients: true })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    await user.type(screen.getByLabelText('Nombre'), 'Luna')
    await user.click(screen.getByRole('combobox', { name: 'Especie' }))
    await user.click(await screen.findByRole('option', { name: 'Perro' }))
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    await user.type(screen.getByLabelText('Titular'), 'yuri')
    await user.click(await screen.findByRole('button', { name: 'Registrar al titular ahora' }))
    expect(screen.getByLabelText('Nombre completo del titular')).toHaveValue('yuri')
    await user.clear(screen.getByLabelText('Nombre completo del titular'))
    await user.type(screen.getByLabelText('Nombre completo del titular'), 'Yuri Nuevo')
    await user.type(screen.getByLabelText('Número de documento'), '45678912')
    await user.type(screen.getByLabelText('Teléfono (opcional)'), '987654321')
    await user.click(screen.getByRole('button', { name: 'Registrar y usar como titular' }))

    expect(await screen.findByText('Titular principal')).toBeInTheDocument()
    expect(callsTo(mock, 'POST', '/clients')).toHaveLength(1)
    expect(bodyOf(callsTo(mock, 'POST', '/clients')[0] as [string, RequestInit])).toMatchObject({
      kind: 'person', full_name: 'Yuri Nuevo', document_type: 'dni', document_number: '45678912', contacts: [{ type: 'phone', value: '987654321' }],
    })

    await user.click(screen.getByRole('button', { name: 'Registrar paciente' }))
    await waitFor(() => expect(callsTo(mock, 'POST', '/patients')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/patients')[0] as [string, RequestInit])).toMatchObject({ name: 'Luna', owners: [{ client_id: 'C9', is_primary: true }] })
  })

  it('permite registrar como titular a una empresa con su RUC y cada tipo conserva su número', async () => {
    const mock = setup(['patients.patient.view', 'patients.patient.create', 'clients.client.create'], { noClients: true })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    await user.type(screen.getByLabelText('Nombre'), 'Luna')
    await user.click(screen.getByRole('combobox', { name: 'Especie' }))
    await user.click(await screen.findByRole('option', { name: 'Perro' }))
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    await user.type(screen.getByLabelText('Titular'), 'Agro')
    await user.click(await screen.findByRole('button', { name: 'Registrar al titular ahora' }))
    await user.type(screen.getByLabelText('Número de documento'), '45678912')

    await user.click(screen.getByRole('radio', { name: 'Empresa' }))
    expect(screen.getByLabelText('Razón social')).toHaveValue('Agro')
    expect(screen.queryByLabelText('Tipo de documento')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('RUC'), '20100070970')

    // Al volver a Persona, el DNI sigue ahí.
    await user.click(screen.getByRole('radio', { name: 'Persona' }))
    expect(screen.getByLabelText('Número de documento')).toHaveValue('45678912')
    await user.click(screen.getByRole('radio', { name: 'Empresa' }))
    expect(screen.getByLabelText('RUC')).toHaveValue('20100070970')

    await user.click(screen.getByRole('button', { name: 'Registrar y usar como titular' }))

    expect(await screen.findByText('Titular principal')).toBeInTheDocument()
    expect(bodyOf(callsTo(mock, 'POST', '/clients')[0] as [string, RequestInit])).toMatchObject({
      kind: 'company', full_name: 'Agro', document_type: 'ruc', document_number: '20100070970',
    })
  })

  it('si el titular se parece a uno registrado, ofrece usar al existente', async () => {
    const candidate = { id: 'C1', full_name: 'José Pérez', document_type: 'dni', document_number: '45678912' }
    setup(['patients.patient.view', 'patients.patient.create', 'clients.client.create'], {
      noClients: true,
      onPost: (url) => (url.endsWith('/clients') ? problem(409, { detail: 'dup', code: 'possible_duplicates', candidates: [candidate] }) : json({ data: DETAIL }, 201)),
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Nuevo paciente' }))
    await user.type(screen.getByLabelText('Nombre'), 'Luna')
    await user.click(screen.getByRole('combobox', { name: 'Especie' }))
    await user.click(await screen.findByRole('option', { name: 'Perro' }))
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await user.type(screen.getByLabelText('Titular'), 'jose')
    await user.click(await screen.findByRole('button', { name: 'Registrar al titular ahora' }))
    await user.type(screen.getByLabelText('Nombre completo del titular'), 'Jose Perez')
    await user.type(screen.getByLabelText('Número de documento'), '45678912')
    await user.click(screen.getByRole('button', { name: 'Registrar y usar como titular' }))

    expect(await screen.findByText('Este titular se parece a uno ya registrado.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Usar a José Pérez' }))
    expect(await screen.findByText('Titular principal')).toBeInTheDocument()
  })
})
