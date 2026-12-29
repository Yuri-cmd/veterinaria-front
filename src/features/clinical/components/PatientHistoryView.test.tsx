import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

const printed = vi.hoisted(() => ({ html: [] as string[] }))
vi.mock('../../../shared/print', async (original) => ({ ...(await original<typeof import('../../../shared/print')>()), printHtml: (html: string) => printed.html.push(html) }))
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { buildHistoryHtml } from '../historyPrint'
import { PatientHistoryView } from './PatientHistoryView'
import { WeightChart } from './WeightChart'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const HISTORY = {
  patient: { id: 'P1', name: 'Max', code: 'PAC-000001', species: 'dog', status: 'active' },
  total: 2,
  staff_options: [{ id: 'S1', name: 'Dra. Rosa Vega' }],
  latest_vitals: { id: 'V1', source: 'consulta', measured_at: '2027-01-20T14:30:00Z', weight_kg: 12.4, temperature_c: 39.1, heart_rate: null, respiratory_rate: null, bp_systolic: null, bp_diastolic: null, spo2: null, note: null },
  active_medications: [
    { prescription_id: 'RX1', prescription_code: 'REC-2027-000001', item_id: 'I1', medication: 'Amoxicilina', dose_amount: 20, dose_unit: 'mg_kg', route: 'oral', frequency_hours: 12, duration_days: 7, prescriber: 'Dra. Rosa Vega', started_at: '2027-01-20T10:00:00Z', ends_at: '2027-01-27T10:00:00Z', last_administration: { status: 'given', status_label: 'Administrada', at: '2027-01-21T08:00:00Z' } },
  ],
  prescriptions: [
    { id: 'RX1', code: 'REC-2027-000001', version: 1, status: 'issued', status_label: 'Emitida', occurred_at: '2027-01-10T15:00:00Z', encounter_id: 'E1', staff: 'Dra. Rosa Vega', medications: ['Amoxicilina'] },
  ],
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

const FORM = {
  kinds: { general: 'Consulta general', follow_up: 'Control' },
  general: { attitude: 'Actitud' },
  systems: { digestive: 'Digestivo' },
  anamnesis: { an_symptoms: 'Síntomas' },
}

const CLOSED = {
  id: 'E1', code: 'CON-2027-000001', status: 'closed', status_label: 'Cerrada', kind: 'general', kind_label: 'Consulta general', patient: null, client: null, staff: { id: 'S1', name: 'Dra. Rosa Vega' },
  reason: 'Vómitos <b>fuertes</b>', occurred_at: '2027-01-02T15:00:00Z', recorded_at: '2027-01-02T15:00:00Z', is_late: false, closed_at: '2027-01-02T16:00:00Z', lock_version: 3,
  anamnesis: { an_symptoms: 'Vomita tras comer' },
  exam: { 'general.attitude': { status: 'normal', source: 'observed', finding: null }, 'system.digestive': { status: 'abnormal', source: 'observed', finding: 'Abdomen sensible' } },
  assessment: 'Gastritis', plan: 'Dieta blanda', closing_summary: 'Alta con dieta', addenda: [], vitals: [],
  diagnoses: [{ id: 'R1', type: 'confirmed', type_label: 'Confirmado', is_primary: true, note: null, diagnosis: { name: 'Gastritis' } }],
}

const EXPORT = {
  patient: { id: 'P1', name: 'Max', code: 'PAC-000001', species: 'dog', breed: null, sex: null },
  generated_at: '2027-02-01T10:00:00Z', generated_by: 'Dra. Rosa Vega', reason: 'Traslado a otra clínica', encounters: [CLOSED],
}

function setup(permissions = ['clinical.encounter.view', 'clinical.encounter.edit']) {
  const queries: string[] = []
  const exports: Record<string, unknown>[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
      if (url.includes('/history/export')) {
        exports.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
        return json({ data: EXPORT })
      }
      if (url.includes('/history')) {
        queries.push(url.split('?')[1] ?? '')
        return json({ data: url.includes('diagnosis=lepto') ? { ...HISTORY, encounters: [], prescriptions: [] } : HISTORY })
      }
      if (url.includes('/problems')) return json({ data: [{ id: 'PR1', status: 'active', status_label: 'Activo', onset_date: '2027-01-02', resolved_on: null, source_encounter_id: 'E1', diagnosis: { id: 'D1', name: 'Gastritis' } }] })
      if (url.includes('/alerts')) return json({ data: [] })
      if (url.endsWith('/clinical/encounter-form')) return json({ data: FORM })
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
  return { queries, exports }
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
    const timeline = screen.getByRole('list', { name: 'Eventos del paciente' })
    const items = within(timeline).getAllByRole('listitem')
    expect(items).toHaveLength(3)
    // Ordenadas por fecha: la receta queda entre las dos consultas.
    expect(within(items[1]).getByText(/REC-2027-000001/)).toBeInTheDocument()
    expect(within(timeline).getByText('Gastritis · Confirmado')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Iniciar consulta' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Curva de peso: 2 pesajes, el último de 12.4 kg/ })).toBeInTheDocument()
  })

  it('muestra la medicación activa con su receta y su última toma', async () => {
    setup()

    const section = (await screen.findByRole('heading', { name: 'Medicación activa' })).closest('section') as HTMLElement
    expect(within(section).getByText('Amoxicilina')).toBeInTheDocument()
    expect(within(section).getByText(/20 mg por kilo cada 12 h/)).toBeInTheDocument()
    expect(within(section).getByText(/Receta REC-2027-000001/)).toBeInTheDocument()
    expect(within(section).getByText(/última toma: administrada/)).toBeInTheDocument()
  })

  it('al filtrar por diagnóstico envía el filtro y avisa si nada coincide', async () => {
    const user = userEvent.setup()
    const { queries } = setup()
    await screen.findByRole('heading', { name: 'Historia clínica de Max' })

    await user.type(screen.getByLabelText('Diagnóstico'), 'lepto')

    await waitFor(() => expect(queries.some((query) => query.includes('diagnosis=lepto'))).toBe(true))
    expect(await screen.findByText('Nada coincide con esos filtros.')).toBeInTheDocument()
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

describe('exportar la historia', () => {
  it('pide un motivo, lo envía y abre la impresión con las consultas cerradas', async () => {
    const user = userEvent.setup()
    printed.html.length = 0
    const { exports } = setup(['clinical.encounter.view', 'records.record.export'])
    await screen.findByRole('heading', { name: 'Historia clínica de Max' })

    await user.click(screen.getByRole('button', { name: 'Exportar historia' }))
    const form = await screen.findByRole('form', { name: 'Exportar historia clínica' })
    expect(within(form).getByRole('button', { name: 'Exportar' })).toBeDisabled()
    await user.type(within(form).getByLabelText('Motivo de la exportación'), 'Traslado a otra clínica')
    await user.click(within(form).getByRole('button', { name: 'Exportar' }))

    await waitFor(() => expect(exports).toEqual([{ reason: 'Traslado a otra clínica' }]))
    await waitFor(() => expect(printed.html).toHaveLength(1))
    expect(printed.html[0]).toContain('Historia clínica de Max')
  })

  it('sin el permiso de exportar no ofrece el botón', async () => {
    setup(['clinical.encounter.view'])
    await screen.findByRole('heading', { name: 'Historia clínica de Max' })

    expect(screen.queryByRole('button', { name: 'Exportar historia' })).not.toBeInTheDocument()
  })

  it('el documento escapa el texto libre y trae motivo, hallazgos y diagnósticos', () => {
    const html = buildHistoryHtml(EXPORT as never, FORM as never)

    expect(html).toContain('Vómitos &lt;b&gt;fuertes&lt;/b&gt;')
    expect(html).not.toContain('<b>fuertes</b>')
    expect(html).toContain('Motivo de la exportación: Traslado a otra clínica')
    expect(html).toContain('Abdomen sensible')
    expect(html).toContain('Gastritis · Confirmado (principal)')
    expect(html).toContain('no es un documento emitido ni firmado')
  })
})
