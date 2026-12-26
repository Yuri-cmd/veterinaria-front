import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import type { ManualAlert, Patient } from '../api'
import { PatientDetail } from './PatientDetail'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const PATIENT = {
  id: 'P1', code: 'PAC-000001', name: 'Max', species: 'dog', breed: null, sex: null, age: '3 años', status: 'active', microchip: null, tattoo: null, color: null, notes: null,
  reproductive_status: null, birth_date: null, birth_precision: 'unknown', birth_estimated: false, death: null, owners: [], weights: [], lock_version: 4,
} as unknown as Patient

const MANUAL: ManualAlert = {
  id: 'M1', kind: 'handling_risk', severity: 'critical', title: 'Muerde al manipular', detail: 'Usar bozal.', status: 'active', status_reason: null,
  created_by: { id: 'U1', name: 'Rosa Recepción' }, created_at: '2026-12-01T10:00:00Z', lock_version: 3,
}
const FEED = [
  { id: 'M1', origin: 'manual', kind: 'handling_risk', severity: 'critical', title: 'Muerde al manipular', detail: 'Usar bozal.', lock_version: 3 },
  { id: 'A1', origin: 'allergy', kind: 'allergy', severity: 'warning', title: 'Alergia: Pollo', detail: null, lock_version: null },
]

function setup(permissions: string[], feed: unknown[] = FEED) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (url.includes('/catalogs/')) return json({ data: [{ code: 'dog', name: 'Perro' }] })
    if (url.endsWith('/alerts/manage')) return json({ data: [MANUAL, { ...MANUAL, id: 'M2', title: 'Ya no aplica', status: 'resolved' }] })
    if (url.endsWith('/alerts')) return method === 'GET' ? json({ data: feed }) : json({ data: MANUAL }, 201)
    if (/\/alerts\/M\d$/.test(url)) return json({ data: MANUAL })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PatientDetail patient={PATIENT} onEdit={() => undefined} onMerge={() => undefined} onClose={() => undefined} />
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

const RECEPTION = ['patients.patient.view', 'patients.alert.manage']

describe('Alertas del paciente', () => {
  it('el resumen de la ficha muestra las alertas vigentes y la pestaña dice cuántas son', async () => {
    setup(['patients.patient.view'])

    const list = await screen.findByRole('list', { name: 'Alertas del paciente' })
    expect(within(list).getByText('Muerde al manipular')).toBeInTheDocument()
    expect(within(list).getByText('Alergia: Pollo')).toBeInTheDocument()
    expect(await screen.findByRole('tab', { name: 'Alertas (2)' })).toBeInTheDocument()
  })

  it('sin alertas no pinta nada en el resumen', async () => {
    setup(['patients.patient.view'], [])

    expect(await screen.findByRole('heading', { name: 'Max' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Alertas del paciente' })).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Alertas' })).toBeInTheDocument()
  })

  it('quien no administra alertas las ve sin acciones', async () => {
    setup(['patients.patient.view'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: /^Alertas/ }))

    expect(await screen.findByText('Avisos del equipo')).toBeInTheDocument()
    expect(screen.getByText('Alertas automáticas')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Agregar alerta' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
  })

  it('registra un aviso del equipo con su tipo e importancia', async () => {
    const mock = setup(RECEPTION)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: /^Alertas/ }))

    await user.click(await screen.findByRole('button', { name: 'Agregar alerta' }))
    const form = screen.getByRole('form', { name: 'Nueva alerta' })
    await user.click(within(form).getByRole('radio', { name: 'Restricción' }))
    await user.click(within(form).getByRole('radio', { name: 'Importante' }))
    await user.type(within(form).getByLabelText('¿Qué hay que tener en cuenta?'), 'No entregar sin autorización')
    await user.click(within(form).getByRole('button', { name: 'Guardar alerta' }))

    await waitFor(() => expect(writes(mock, 'POST', '/patients/P1/alerts')).toHaveLength(1))
    expect(bodyOf(writes(mock, 'POST', '/patients/P1/alerts')[0] as [string, RequestInit])).toEqual({
      kind: 'restriction', severity: 'critical', title: 'No entregar sin autorización', detail: null,
    })
  })

  it('marcar como resuelta envía el cambio de estado con la versión', async () => {
    const mock = setup(RECEPTION)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: /^Alertas/ }))

    await user.click(await screen.findByRole('button', { name: 'Marcar resuelta' }))

    await waitFor(() => expect(writes(mock, 'PUT', '/alerts/M1')).toHaveLength(1))
    expect(bodyOf(writes(mock, 'PUT', '/alerts/M1')[0] as [string, RequestInit])).toMatchObject({ title: 'Muerde al manipular', status: 'resolved', lock_version: 3 })
  })

  it('marcar como error exige un motivo', async () => {
    const mock = setup(RECEPTION)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: /^Alertas/ }))
    const card = (await screen.findByText('Muerde al manipular', { selector: 'span.font-title' })).closest('li') as HTMLElement

    await user.click(within(card).getByRole('button', { name: 'Fue un error' }))
    const submit = within(card).getByRole('button', { name: 'Marcar como error' })
    expect(submit).toBeDisabled()
    await user.type(within(card).getByLabelText('¿Por qué se marca como error?'), 'Era de otro paciente')
    await user.click(submit)

    await waitFor(() => expect(writes(mock, 'PUT', '/alerts/M1')).toHaveLength(1))
    expect(bodyOf(writes(mock, 'PUT', '/alerts/M1')[0] as [string, RequestInit])).toMatchObject({ status: 'entered_in_error', status_reason: 'Era de otro paciente' })
  })

  it('lo resuelto queda oculto hasta pedirlo', async () => {
    setup(RECEPTION)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: /^Alertas/ }))
    await screen.findByRole('button', { name: 'Marcar resuelta' })

    expect(screen.queryByText('Ya no aplica')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ver resueltas y corregidas (1)' }))
    expect(screen.getByText('Ya no aplica')).toBeInTheDocument()
  })
})
