import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { ClinicalPage } from './ClinicalPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const DEFINITION = {
  kinds: { general: 'Consulta general' },
  general: { attitude: 'Actitud', hydration: 'Hidratación' },
  systems: { cardiovascular: 'Cardiovascular', digestive: 'Digestivo' },
  anamnesis: { an_symptoms: 'Síntomas', an_diet: 'Alimentación' },
  statuses: { normal: 'Normal', abnormal: 'Anormal', not_evaluated: 'No evaluado' },
  sources: { reported: 'Reportado', observed: 'Observado' },
  severities: { mild: 'Leve', severe: 'Grave' },
  prognoses: { good: 'Bueno', poor: 'Malo' },
  reporters: { owner: 'El titular', caretaker: 'Un cuidador' },
}

const GASTRITIS = {
  id: 'D1', name: 'Gastritis', synonyms: [], classification: 'digestive', classification_label: 'Digestivo', species: [], is_zoonotic: false, risk: 'low', risk_label: 'Bajo', is_active: true, replaced_by: null,
}
const LEPTO = { ...GASTRITIS, id: 'D2', name: 'Leptospirosis', is_zoonotic: true, risk: 'high', risk_label: 'Alto' }
const CATALOG = [GASTRITIS, LEPTO]

const ITEMS = ['general.attitude', 'general.hydration', 'system.cardiovascular', 'system.digestive']

function encounter(overrides: Record<string, unknown> = {}) {
  return {
    id: 'E1', code: 'CON-2027-000001', status: 'draft', status_label: 'En curso', kind: 'general', kind_label: 'Consulta general',
    patient: { id: 'P1', name: 'Max', code: 'PAC-000001', species: 'dog' }, client: { id: 'C1', name: 'José Pérez' }, staff: { id: 'S1', name: 'Dra. Rosa Vega' },
    reason: 'Control general', occurred_at: '2027-01-20T15:00:00Z', recorded_at: '2027-01-20T15:00:00Z', is_late: false, closed_at: null, lock_version: 0,
    admission: { id: 'A1', code: 'ADM-2027-000001' }, late_reason: null, reported_by: null,
    anamnesis: { an_symptoms: null, an_diet: null },
    exam: Object.fromEntries(ITEMS.map((key) => [key, { status: 'not_evaluated', source: 'observed', finding: null }])),
    assessment: null, severity: null, prognosis: null, plan: null, restricted_note: null, has_restricted_note: false, closing_summary: null,
    addenda: [], diagnoses: [], vitals: [], missing: ['Escribe el motivo de la consulta.', 'Escribe la evaluación o impresión clínica.'],
    ...overrides,
  }
}

interface Calls {
  patches: Record<string, unknown>[]
  posts: { url: string; body: Record<string, unknown> }[]
}

function setup(permissions: string[], route: string, current = encounter(), respond?: (method: string, url: string, body: Record<string, unknown>) => Response | undefined) {
  const calls: Calls = { patches: [], posts: [] }
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {}
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    const custom = respond?.(method, url, body)
    if (custom) return custom
    if (method === 'PATCH') {
      calls.patches.push(body)
      return json({ data: { ...current, lock_version: current.lock_version + 1 } })
    }
    if (method === 'POST') {
      calls.posts.push({ url, body })
      return json({ data: current }, 201)
    }
    if (url.endsWith('/clinical/encounter-form')) return json({ data: DEFINITION })
    if (url.includes('/clinical/encounters?')) return json({ data: [{ ...current }] })
    if (/\/clinical\/encounters\/E1$/.test(url)) return json({ data: current })
    if (url.includes('/alerts')) return json({ data: [] })
    if (url.includes('/problems')) return json({ data: [] })
    if (url.includes('/clinical/diagnoses')) return json({ data: CATALOG })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/historias" element={<ClinicalPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return calls
}

const VET = ['clinical.encounter.view', 'clinical.encounter.edit', 'clinical.encounter.close', 'clinical.addendum.create']

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  clearActiveBranch()
})

describe('ClinicalPage', () => {
  it('lista las consultas en curso y permite continuar una', async () => {
    setup(VET, '/historias')

    const list = await screen.findByRole('list', { name: 'Consultas' })
    expect(within(list).getByText('CON-2027-000001', { exact: false })).toBeInTheDocument()
    expect(within(list).getByText('En curso')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continuar la consulta de Max' })).toBeInTheDocument()
  })

  it('abrir desde una admisión crea la consulta y lleva a su pantalla', async () => {
    const calls = setup(VET, '/historias?admision=A1')

    expect(await screen.findByRole('heading', { name: /Max · Consulta general/ })).toBeInTheDocument()
    expect(calls.posts[0]).toEqual({ url: expect.stringContaining('/clinical/encounters'), body: { admission_id: 'A1' } })
  })

  it('si el usuario no está vinculado al personal, dice qué hacer en vez de abrir la consulta', async () => {
    setup(VET, '/historias?paciente=P1', encounter(), (method) =>
      method === 'POST'
        ? json({ title: 'Sin ficha', status: 422, detail: 'Tu usuario no está vinculado a una persona del personal activa.', errors: {} }, 422)
        : undefined,
    )

    expect(await screen.findByText(/no está vinculado a una persona del personal/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Volver' })).toBeInTheDocument()
  })
})

describe('ConsultationEditor', () => {
  it('muestra todo el examen «no evaluado» y dice qué falta para cerrar', async () => {
    const user = userEvent.setup()
    setup(VET, '/historias?consulta=E1')

    await screen.findByRole('heading', { name: /Max · Consulta general/ })
    await user.click(screen.getByRole('tab', { name: 'Examen físico' }))
    const group = screen.getByRole('radiogroup', { name: 'Resultado de Actitud' })
    expect(within(group).getByRole('radio', { name: 'No evaluado' })).toBeChecked()
    expect(within(screen.getByRole('radiogroup', { name: 'Resultado de Digestivo' })).getByRole('radio', { name: 'No evaluado' })).toBeChecked()

    await user.click(screen.getByRole('tab', { name: 'Cierre' }))
    expect(screen.getByText('Antes de cerrar falta:')).toBeInTheDocument()
    expect(screen.getByText('Escribe el motivo de la consulta.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cerrar consulta' })).toBeDisabled()
  })

  it('autoguarda lo escrito con la versión que tenía y solo envía lo que cambió', async () => {
    const user = userEvent.setup()
    const calls = setup(VET, '/historias?consulta=E1')
    await screen.findByRole('heading', { name: /Max · Consulta general/ })

    await user.type(screen.getByLabelText('Síntomas'), 'Vomita')

    await waitFor(() => expect(calls.patches).toHaveLength(1), { timeout: 4000 })
    expect(calls.patches[0]).toEqual({ lock_version: 0, an_symptoms: 'Vomita' })
    expect(await screen.findByText('Todo guardado')).toBeInTheDocument()
  })

  it('un hallazgo anormal pide su descripción y se guarda dentro del examen', async () => {
    const user = userEvent.setup()
    const calls = setup(VET, '/historias?consulta=E1')
    await screen.findByRole('heading', { name: /Max · Consulta general/ })
    await user.click(screen.getByRole('tab', { name: 'Examen físico' }))

    await user.click(within(screen.getByRole('radiogroup', { name: 'Resultado de Digestivo' })).getByRole('radio', { name: 'Anormal' }))
    await user.type(await screen.findByLabelText('Hallazgo en Digestivo'), 'Abdomen sensible')

    await waitFor(() => expect(calls.patches.length).toBeGreaterThan(0), { timeout: 4000 })
    const last = calls.patches.at(-1) as { exam: Record<string, { status?: string; finding?: string }> }
    expect(last.exam['system.digestive']).toMatchObject({ status: 'abnormal' })
  })

  it('si otra persona guardó antes, avisa y no sigue pisando su trabajo', async () => {
    const user = userEvent.setup()
    setup(VET, '/historias?consulta=E1', encounter(), (method) =>
      method === 'PATCH' ? json({ title: 'Conflicto', status: 409, detail: 'Otra persona modificó este registro.', errors: {} }, 409) : undefined,
    )
    await screen.findByRole('heading', { name: /Max · Consulta general/ })

    await user.type(screen.getByLabelText('Síntomas'), 'Tos')

    expect(await screen.findByText(/Otra persona guardó cambios en esta consulta/, undefined, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recargar la consulta' })).toBeInTheDocument()
    expect(screen.getByLabelText('Síntomas')).toBeDisabled()
  })

  it('cerrada, no se edita y permite agregar una adenda a quien tiene el permiso', async () => {
    const user = userEvent.setup()
    const closed = encounter({
      status: 'closed', status_label: 'Cerrada', closed_at: '2027-01-20T16:00:00Z', closing_summary: 'Gastritis leve, dieta blanda', missing: [],
      addenda: [{ id: 'D1', reason: 'Error en la dosis', body: 'Se corrige la dosis anotada.', author: 'Dra. Rosa Vega', created_at: '2027-01-21T10:00:00Z' }],
    })
    setup(VET, '/historias?consulta=E1', closed)
    await screen.findByRole('heading', { name: /Max · Consulta general/ })

    expect(screen.getByLabelText('Síntomas')).toBeDisabled()
    await user.click(screen.getByRole('tab', { name: 'Cierre' }))
    expect(screen.getByText('Gastritis leve, dieta blanda')).toBeInTheDocument()
    expect(screen.getByText(/Error en la dosis/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agregar una adenda' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cerrar consulta' })).not.toBeInTheDocument()
  })

  it('quien no puede cerrar completa la consulta pero no ve el botón de cierre', async () => {
    const user = userEvent.setup()
    setup(['clinical.encounter.view', 'clinical.encounter.edit'], '/historias?consulta=E1')
    await screen.findByRole('heading', { name: /Max · Consulta general/ })

    await user.click(screen.getByRole('tab', { name: 'Cierre' }))

    expect(screen.queryByRole('button', { name: 'Cerrar consulta' })).not.toBeInTheDocument()
    expect(screen.getByText(/la cierra un veterinario/)).toBeInTheDocument()
  })

  it('la nota restringida solo aparece con el permiso', async () => {
    const user = userEvent.setup()
    setup([...VET, 'clinical.note.view_restricted'], '/historias?consulta=E1')
    await screen.findByRole('heading', { name: /Max · Consulta general/ })

    await user.click(screen.getByRole('tab', { name: 'Evaluación y plan' }))

    expect(screen.getByLabelText('Nota restringida')).toBeInTheDocument()
  })

  it('registra signos vitales con un botón «+» y los muestra junto a los del triaje', async () => {
    const user = userEvent.setup()
    const reading = { id: 'V1', source: 'triaje', measured_at: '2027-01-20T14:30:00Z', weight_kg: 12.4, temperature_c: null, heart_rate: 90, respiratory_rate: null, bp_systolic: null, bp_diastolic: null, spo2: null, note: null }
    const calls = setup(VET, '/historias?consulta=E1', encounter({ vitals: [reading] }))
    await screen.findByRole('heading', { name: /Max · Consulta general/ })

    await user.click(screen.getByRole('tab', { name: 'Examen físico' }))
    expect(screen.getByText(/Peso 12.4 kg · FC 90 lpm/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Registrar signos vitales' }))
    const form = screen.getByRole('form', { name: 'Registrar signos vitales' })
    expect(within(form).getByRole('button', { name: 'Guardar signos vitales' })).toBeDisabled()
    await user.type(within(form).getByLabelText('Temperatura (°C)'), '39,1')
    await user.click(within(form).getByRole('button', { name: 'Guardar signos vitales' }))

    await waitFor(() => expect(calls.posts.find((post) => post.url.endsWith('/vitals'))?.body).toEqual({ temperature_c: 39.1 }))
  })

  it('agrega un diagnóstico del catálogo y lo anota como presuntivo', async () => {
    const user = userEvent.setup()
    const calls = setup(VET, '/historias?consulta=E1')
    await screen.findByRole('heading', { name: /Max · Consulta general/ })

    await user.click(screen.getByRole('tab', { name: 'Evaluación y plan' }))
    expect(screen.getByText(/Aún no hay diagnósticos/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Agregar diagnóstico' }))
    expect(screen.queryByRole('radio', { name: 'Confirmado' })).not.toBeInTheDocument()
    expect(await screen.findByText('Zoonosis')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: /Gastritis/ }))

    await waitFor(() => expect(calls.posts.find((post) => post.url.endsWith('/diagnoses'))?.body).toEqual({ diagnosis_id: 'D1', type: 'presumptive', is_primary: true }))
  })

  it('quien valida diagnósticos puede confirmar; quien no, ve el diagnóstico confirmado sin acciones', async () => {
    const user = userEvent.setup()
    const confirmed = { id: 'R1', type: 'confirmed', type_label: 'Confirmado', is_primary: true, note: null, diagnosis: GASTRITIS }
    setup(VET, '/historias?consulta=E1', encounter({ diagnoses: [confirmed] }))
    await screen.findByRole('heading', { name: /Max · Consulta general/ })
    await user.click(screen.getByRole('tab', { name: 'Evaluación y plan' }))
    expect(screen.getByText('Gastritis')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Quitar Gastritis' })).not.toBeInTheDocument()
  })

  it('quien valida diagnósticos ve «Confirmar» en uno presuntivo y puede quitarlo', async () => {
    const user = userEvent.setup()
    const presumptive = { id: 'R1', type: 'presumptive', type_label: 'Presuntivo', is_primary: false, note: null, diagnosis: LEPTO }
    setup([...VET, 'clinical.diagnosis.validate'], '/historias?consulta=E1', encounter({ diagnoses: [presumptive] }))
    await screen.findByRole('heading', { name: /Max · Consulta general/ })
    await user.click(screen.getByRole('tab', { name: 'Evaluación y plan' }))

    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Quitar Leptospirosis' })).toBeInTheDocument()
    expect(screen.getByText('Zoonosis')).toBeInTheDocument()
  })
})
