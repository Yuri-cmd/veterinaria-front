import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import type { EmergencySummary as Summary, Patient } from '../api'
import { PatientDetail } from './PatientDetail'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const PATIENT = {
  id: 'P1', code: 'PAC-000001', name: 'Max', species: 'dog', breed: null, sex: null, age: '3 años', status: 'active', microchip: null, tattoo: null, color: null, notes: null,
  reproductive_status: null, birth_date: null, birth_precision: 'unknown', birth_estimated: false, death: null, owners: [], weights: [], lock_version: 4,
} as unknown as Patient

const SUMMARY: Summary = {
  patient: {
    id: 'P1', code: 'PAC-000001', name: 'Max', species: 'dog', breed: null, sex: null, reproductive_status: null, age: '3 años', color: 'dorado', microchip: '985112003456789',
    status: 'active', is_provisional: false, last_weight_kg: '12.500', last_weight_at: '2027-01-10T10:00:00Z',
  },
  owner: { client_id: 'C1', full_name: 'Ana Ruiz', phone: '+51987654321' },
  alerts: [{ id: 'M1', origin: 'manual', kind: 'handling_risk', severity: 'critical', title: 'Muerde al manipular', detail: null, lock_version: 1 }],
  allergies: [{ substance: 'Penicilina', severity: 'severe' }],
  conditions: ['Dermatitis atópica'],
  clinical_included: true,
  generated_at: '2027-01-14T15:00:00Z',
}

function setup(permissions: string[], summary: Summary | Response = SUMMARY) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (url.includes('/catalogs/')) return json({ data: [{ code: 'dog', name: 'Perro' }] })
    if (url.endsWith('/emergency-summary')) return summary instanceof Response ? summary : json({ data: summary })
    if (url.endsWith('/alerts')) return json({ data: [] })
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

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('Resumen de emergencia', () => {
  it('muestra identidad, a quién llamar, alergias y condiciones crónicas', async () => {
    setup(['patients.patient.view', 'patients.background.view'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('tab', { name: 'Emergencia' }))
    const summary = await screen.findByRole('region', { name: 'Resumen de emergencia' })

    expect(within(summary).getByText(/12[.,]5 kg/)).toBeInTheDocument()
    expect(within(summary).getByText('985112003456789')).toBeInTheDocument()
    expect(within(summary).getByText('Ana Ruiz', { exact: false })).toBeInTheDocument()
    expect(within(summary).getByRole('link', { name: '+51987654321' })).toHaveAttribute('href', 'tel:+51987654321')
    expect(within(summary).getByText('Muerde al manipular')).toBeInTheDocument()
    expect(within(summary).getByText('Penicilina')).toBeInTheDocument()
    expect(within(summary).getByText('Grave')).toBeInTheDocument()
    expect(within(summary).getByText('Dermatitis atópica')).toBeInTheDocument()
  })

  it('quien no ve antecedentes solo ve lo operativo y se le explica por qué falta lo clínico', async () => {
    setup(['patients.patient.view'], { ...SUMMARY, allergies: [], conditions: [], clinical_included: false })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('tab', { name: 'Emergencia' }))
    const summary = await screen.findByRole('region', { name: 'Resumen de emergencia' })

    expect(within(summary).queryByText('Alergias vigentes')).not.toBeInTheDocument()
    expect(within(summary).getByText(/solo los ven quienes tienen acceso a la información clínica/)).toBeInTheDocument()
  })

  it('un paciente provisional dice que no hay titular al que llamar', async () => {
    setup(['patients.patient.view'], { ...SUMMARY, owner: null, clinical_included: false, allergies: [], conditions: [] })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('tab', { name: 'Emergencia' }))

    expect(await screen.findByText('Sin titular identificado')).toBeInTheDocument()
  })

  it('si falla la carga avisa y no deja la pantalla en blanco', async () => {
    setup(['patients.patient.view'], json({ title: 'Error' }, 500))
    const user = userEvent.setup()

    await user.click(await screen.findByRole('tab', { name: 'Emergencia' }))

    expect(await screen.findByText(/No se pudo cargar el resumen de emergencia/)).toBeInTheDocument()
  })

  it('la ficha ofrece imprimir la etiqueta', async () => {
    setup(['patients.patient.view'])

    expect(await screen.findByRole('button', { name: 'Imprimir etiqueta' })).toBeInTheDocument()
  })
})
