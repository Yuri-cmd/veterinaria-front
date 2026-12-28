import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { PatientHistoryView } from './PatientHistoryView'
import { WeightChart } from './WeightChart'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const HISTORY = {
  patient: { id: 'P1', name: 'Max', code: 'PAC-000001', species: 'dog', status: 'active' },
  total: 2,
  latest_vitals: { id: 'V1', source: 'consulta', measured_at: '2027-01-20T14:30:00Z', weight_kg: 12.4, temperature_c: 39.1, heart_rate: null, respiratory_rate: null, bp_systolic: null, bp_diastolic: null, spo2: null, note: null },
  weights: [
    { id: 'W1', measured_at: '2027-01-01T10:00:00Z', weight_kg: 11.8 },
    { id: 'W2', measured_at: '2027-01-20T10:00:00Z', weight_kg: 12.4 },
  ],
  encounters: [
    { id: 'E2', code: 'CON-2027-000002', status: 'draft', status_label: 'En curso', kind: 'follow_up', kind_label: 'Control', occurred_at: '2027-01-20T15:00:00Z', is_late: false, staff: 'Dra. Rosa Vega', reason: 'Control', severity: null, diagnoses: [] },
    {
      id: 'E1', code: 'CON-2027-000001', status: 'closed', status_label: 'Cerrada', kind: 'general', kind_label: 'Consulta general', occurred_at: '2027-01-02T15:00:00Z', is_late: false, staff: 'Dra. Rosa Vega', reason: 'Vómitos', severity: null,
      diagnoses: [{ id: 'R1', name: 'Gastritis', type: 'confirmed', type_label: 'Confirmado', is_primary: true }],
    },
  ],
}

function setup(permissions = ['clinical.encounter.view', 'clinical.encounter.edit']) {
  const queries: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
      if (url.includes('/history')) {
        queries.push(url.split('?')[1] ?? '')
        return json({ data: url.includes('diagnosis=lepto') ? { ...HISTORY, encounters: [] } : HISTORY })
      }
      if (url.includes('/problems')) return json({ data: [{ id: 'PR1', status: 'active', status_label: 'Activo', onset_date: '2027-01-02', resolved_on: null, source_encounter_id: 'E1', diagnosis: { id: 'D1', name: 'Gastritis' } }] })
      if (url.includes('/alerts')) return json({ data: [] })
      if (url.endsWith('/clinical/encounter-form')) return json({ data: { kinds: { general: 'Consulta general', follow_up: 'Control' } } })
      return json({}, 404)
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <PatientHistoryView patientId="P1" onBack={() => undefined} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return queries
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('PatientHistoryView', () => {
  it('muestra el resumen del paciente y su línea de tiempo con los diagnósticos', async () => {
    setup()

    expect(await screen.findByRole('heading', { name: 'Historia clínica de Max' })).toBeInTheDocument()
    expect(screen.getByText(/PAC-000001 · 2 consultas/)).toBeInTheDocument()
    expect(await screen.findByText(/desde 2 de enero de 2027/)).toBeInTheDocument()
    expect(await screen.findByText(/Temp\. 39\.1 °C/)).toBeInTheDocument()
    const timeline = screen.getByRole('list', { name: 'Consultas del paciente' })
    expect(within(timeline).getAllByRole('listitem')).toHaveLength(2)
    expect(within(timeline).getByText('Gastritis · Confirmado')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Iniciar consulta' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Curva de peso: 2 pesajes, el último de 12.4 kg/ })).toBeInTheDocument()
  })

  it('al filtrar por diagnóstico envía el filtro y avisa si nada coincide', async () => {
    const user = userEvent.setup()
    const queries = setup()
    await screen.findByRole('heading', { name: 'Historia clínica de Max' })

    await user.type(screen.getByLabelText('Diagnóstico'), 'lepto')

    await waitFor(() => expect(queries.some((query) => query.includes('diagnosis=lepto'))).toBe(true))
    expect(await screen.findByText('Ninguna consulta coincide con esos filtros.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Quitar filtros' })).toBeInTheDocument()
  })

  it('sin permiso de editar no ofrece iniciar una consulta', async () => {
    setup(['clinical.encounter.view'])
    await screen.findByRole('heading', { name: 'Historia clínica de Max' })

    expect(screen.queryByRole('button', { name: 'Iniciar consulta' })).not.toBeInTheDocument()
  })
})

describe('WeightChart', () => {
  it('sin pesajes dice que no hay y con uno solo muestra el punto', () => {
    const { rerender } = render(<WeightChart points={[]} />)
    expect(screen.getByText('Sin pesajes registrados.')).toBeInTheDocument()

    rerender(<WeightChart points={[{ id: 'W1', measured_at: '2027-01-01T10:00:00Z', weight_kg: 8.2 }]} />)
    expect(screen.getByRole('img', { name: /1 pesajes, el último de 8.2 kg/ })).toBeInTheDocument()
    expect(screen.getByText('Último peso: 8.2 kg')).toBeInTheDocument()
  })
})
