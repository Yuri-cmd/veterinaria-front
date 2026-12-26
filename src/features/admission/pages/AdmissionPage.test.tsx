import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { AdmissionPage } from './AdmissionPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const BASE = {
  allowed_next: [{ value: 'in_triage', label: 'En triaje' }, { value: 'waiting_care', label: 'Esperando atención' }, { value: 'in_care', label: 'En atención' }, { value: 'cancelled', label: 'Cancelada' }],
  appointment: null, staff: null, destination: null, destination_label: null, destination_note: null, status_reason: null, triaged: false, flags: [],
  waiting_minutes: 12, lock_version: 0,
}
const WAITING = {
  ...BASE, id: 'AD1', code: 'ADM-2027-000001', status: 'waiting', status_label: 'En espera', priority: 'urgent', priority_label: 'Urgente',
  patient: { id: 'P1', name: 'Max', code: 'PAC-000001', alert_level: 'critical' }, client: { id: 'C1', name: 'José Pérez' },
  visit_reason: 'Cojea de la pata', arrived_at: '2027-01-20T14:00:00+00:00', arrived_time: '09:00',
}
const IN_CARE = { ...WAITING, id: 'AD2', code: 'ADM-2027-000002', status: 'in_care', status_label: 'En atención', priority: 'scheduled', priority_label: 'Programado', patient: { id: 'P2', name: 'Luna', code: 'PAC-000002', alert_level: null }, visit_reason: null, allowed_next: [{ value: 'done', label: 'Finalizada' }] }
const SCALES = {
  scales: { consciousness: [{ value: 'alert', label: 'Alerta' }, { value: 'depressed', label: 'Decaído' }], hydration: [{ value: 'normal', label: 'Normal' }], mucous: [], capillary_refill: [], mobility: [], breathing: [] },
  labels: { consciousness: { alert: 'Alerta', depressed: 'Decaído' }, hydration: { normal: 'Normal' }, flags: { bleeding: 'Sangrado' } },
  flags: [{ value: 'bleeding', label: 'Sangrado' }],
  priorities: [{ value: 'urgent', label: 'Urgente' }, { value: 'critical', label: 'Crítico' }],
  destinations: [{ value: 'consult', label: 'Consulta' }, { value: 'hospitalization', label: 'Hospitalización' }],
  vital_units: { weight_kg: 'kg' },
}

function setup(permissions: string[], queue: unknown[] = [WAITING, IN_CARE]) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (method === 'POST') return json({ data: WAITING }, 201)
    if (url.includes('/admission/scales')) return json({ data: SCALES })
    if (url.endsWith('/admission/admissions')) return json({ data: queue })
    if (/\/admission\/admissions\/AD1$/.test(url)) return json({ data: { ...WAITING, priority_history: [{ from: null, to: 'Prioritario', note: 'Llegada sin cita', at: 'a', at_time: '09:00' }] } })
    if (url.includes('/scheduling/appointments?')) return json({ data: [{ id: 'A1', code: 'CIT-1', start_time: '09:30', patient: { id: 'P3', name: 'Rocky', code: 'PAC-3' }, client: { name: 'Ana Torres' }, service: { name: 'Vacunación' }, visit_reason: null }] })
    if (/\/patients\/P1\/alerts/.test(url)) return json({ data: [{ id: 'AL1', origin: 'manual', kind: 'handling_risk', severity: 'critical', title: 'Muerde al manipular', detail: null }] })
    if (url.includes('/patients?')) return json({ data: [{ id: 'P1', code: 'PAC-000001', name: 'Max', species: 'dog', alert_level: null, primary_owner: { id: 'C1', full_name: 'José Pérez' } }] })
    if (url.includes('/reasons?category=admission_cancellation')) return json({ data: [{ code: 'left_before_care', label: 'Se retiró antes de ser atendido', requires_note: false }] })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AdmissionPage />
    </QueryClientProvider>,
  )
  return fetchMock
}

const posts = (mock: ReturnType<typeof setup>) => mock.mock.calls.filter(([, init]) => init?.method === 'POST')

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('AdmissionPage', () => {
  it('reparte la cola por columnas con su prioridad, alerta y tiempo de espera', async () => {
    setup(['admission.admission.view'])

    const waiting = await screen.findByRole('region', { name: 'En espera' })
    expect(within(waiting).getByText('Max')).toBeInTheDocument()
    expect(within(waiting).getByText('Urgente')).toBeInTheDocument()
    expect(within(waiting).getByText(/12 min/)).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'En atención' })).getByText('Luna')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'En triaje' })).getByText('Nadie por ahora.')).toBeInTheDocument()
    // Quien solo consulta no registra llegadas.
    expect(screen.queryByRole('button', { name: 'Registrar llegada' })).not.toBeInTheDocument()
  })

  it('registra la llegada de una cita de hoy con un clic', async () => {
    const mock = setup(['admission.admission.view', 'admission.admission.manage', 'scheduling.appointment.view'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Registrar llegada' }))
    await user.click(await screen.findByRole('button', { name: 'Recibir a Rocky' }))

    const call = posts(mock).find(([url]) => String(url).endsWith('/admission/admissions'))
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ appointment_id: 'A1' })
  })

  it('registra una llegada sin cita buscando al paciente', async () => {
    const mock = setup(['admission.admission.view', 'admission.admission.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Registrar llegada' }))
    await user.type(await screen.findByPlaceholderText(/Busca por nombre/), 'max')
    await user.click(await screen.findByRole('button', { name: /PAC-000001 · Tutor/ }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Registrar llegada' }))

    const call = posts(mock).find(([url]) => String(url).endsWith('/admission/admissions'))
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ patient_id: 'P1', priority: 'priority' })
  })

  it('el veterinario ve las alertas, inicia el triaje y guarda la hoja', async () => {
    const mock = setup(['admission.admission.view', 'admission.admission.manage', 'admission.triage.perform'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Abrir admisión de Max' }))
    expect(await screen.findByText('Muerde al manipular')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Hoja de triaje' }))
    const form = await screen.findByRole('form', { name: 'Hoja de triaje' })
    await user.type(within(form).getByLabelText(/Temperatura/), '39.4')
    await user.type(within(form).getByLabelText('Dolor (0 a 10)'), '6')
    await user.click(within(form).getByLabelText('Sangrado'))
    await user.click(within(form).getByRole('button', { name: 'Guardar triaje' }))

    const call = posts(mock).find(([url]) => String(url).endsWith('/admission/admissions/AD1/triage'))
    expect(JSON.parse(String(call?.[1]?.body))).toMatchObject({ pain: 6, flags: ['bleeding'], priority: 'urgent', vitals: { temperature_c: 39.4 } })
  })

  it('recepción cancela con un motivo de lista y no ve acciones clínicas', async () => {
    const mock = setup(['admission.admission.view', 'admission.admission.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Abrir admisión de Max' }))
    expect(screen.queryByRole('button', { name: 'Hoja de triaje' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Iniciar atención' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Cancelar admisión' }))
    const form = await screen.findByRole('form', { name: 'Cancelar admisión' })
    expect(within(form).getByRole('button', { name: 'Cancelar admisión' })).toBeDisabled()
    await user.click(within(form).getByRole('combobox', { name: 'Motivo' }))
    await user.click(await screen.findByRole('option', { name: 'Se retiró antes de ser atendido' }))
    await user.click(within(form).getByRole('button', { name: 'Cancelar admisión' }))

    const call = posts(mock).find(([url]) => String(url).endsWith('/admission/admissions/AD1/transition'))
    expect(JSON.parse(String(call?.[1]?.body))).toMatchObject({ to: 'cancelled', reason_code: 'left_before_care', lock_version: 0 })
  })
})
