import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

const printed = vi.hoisted(() => ({ html: [] as string[] }))
vi.mock('../../../shared/print', async (original) => ({ ...(await original<typeof import('../../../shared/print')>()), printHtml: (html: string) => printed.html.push(html) }))
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { buildPrescriptionHtml } from '../prescriptionPrint'
import type { Prescription } from '../prescriptionsApi'
import { PrescriptionPanel } from './PrescriptionPanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const AMOXI = { id: 'M1', name: 'Amoxicilina', active_ingredient: 'Amoxicilina', form: 'tablet', concentration: '250 mg', presentation: null, is_controlled: false, is_active: true }

function prescription(overrides: Partial<Prescription> = {}): Prescription {
  return {
    id: 'R1', code: null, version: 1, replaces_id: null, status: 'draft', status_label: 'Borrador', patient_id: 'P1', encounter_id: 'E1',
    prescriber: { id: 'S1', name: 'Dra. Sofía Martínez' }, weight_kg: 12.5, weight_measured_at: '2027-01-20T10:00:00Z', instructions: null,
    issued_at: null, voided_at: null, void_reason: null, lock_version: 0, created_at: '2027-01-20T10:00:00Z', allergy_overrides: 0, warnings: [],
    items: [{ id: 'I1', medication: AMOXI, dose_amount: 20, dose_unit: 'mg_kg', route: 'oral', frequency_hours: 12, duration_days: 7, quantity: null, quantity_unit: null, instructions: null, calculation: { weight_kg: 12.5, per_dose: 250, unit: 'mg' } }],
    ...overrides,
  }
}

const PERMISSIONS = ['clinical.encounter.view', 'pharmacy.prescription.issue', 'pharmacy.prescription.modify', 'pharmacy.prescription.void']

function setup(rows: Prescription[], options: { permissions?: string[]; issue?: (body: Record<string, unknown>) => Response; readOnly?: boolean } = {}) {
  const calls: { url: string; body: Record<string, unknown> | null }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
      if (url.includes('/auth/me')) return json({ data: makeSession({ permissions: options.permissions ?? PERMISSIONS }) })
      if (url.includes('/pharmacy/prescriptions?') && (init?.method ?? 'GET') === 'GET') return json({ data: rows })
      if (url.includes('/pharmacy/')) calls.push({ url, body })
      if (url.endsWith('/issue')) return options.issue?.(body ?? {}) ?? json({ data: prescription({ status: 'issued', status_label: 'Emitida', code: 'REC-2027-000001' }) })
      if (url.endsWith('/void')) return json({ data: prescription({ status: 'void', status_label: 'Anulada', code: 'REC-2027-000001' }) })
      if (url.endsWith('/revise')) return json({ data: prescription({ id: 'R2', version: 2 }) }, 201)
      if (url.includes('/pharmacy/medications')) return json({ data: [AMOXI] })
      if (url.includes('/pharmacy/dosage-options')) return json({ data: { dose_units_per_kg: ['mg_kg'], dose_units: ['mg'] } })
      if (url.includes('/catalogs/administration_route')) return json({ data: [{ code: 'oral', name: 'Oral' }] })
      if (init?.method === 'POST' && url.endsWith('/pharmacy/prescriptions')) return json({ data: prescription() }, 201)
      return json({}, 404)
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <PrescriptionPanel encounterId="E1" patientId="P1" patientName="Max" readOnly={options.readOnly ?? false} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { calls }
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
  printed.html.length = 0
})

describe('PrescriptionPanel', () => {
  it('muestra el borrador con la dosis calculada con el peso y sus acciones', async () => {
    setup([prescription()])

    const item = await screen.findByText(/20 mg por kilo → 250 mg por toma cada 12 h por 7 días/)
    expect(item).toBeInTheDocument()
    expect(screen.getAllByText('Borrador')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Emitir receta' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nueva receta' })).toBeInTheDocument()
  })

  it('sin permiso de recetar solo consulta: no hay botones de crear ni emitir', async () => {
    setup([prescription()], { permissions: ['clinical.encounter.view'] })

    await screen.findByText(/250 mg por toma/)
    expect(screen.queryByRole('button', { name: 'Nueva receta' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Emitir receta' })).not.toBeInTheDocument()
  })

  it('crea una receta eligiendo el medicamento y completando la posología con listas', async () => {
    const user = userEvent.setup()
    const { calls } = setup([])
    await user.click(await screen.findByRole('button', { name: 'Nueva receta' }))
    const dialog = await screen.findByRole('dialog')

    await user.click(await within(dialog).findByRole('button', { name: /Amoxicilina/ }))
    expect(within(dialog).getByRole('button', { name: 'Guardar borrador' })).toBeDisabled()
    await user.type(within(dialog).getByLabelText('Dosis'), '20')
    await user.click(within(dialog).getByRole('combobox', { name: 'Unidad de Amoxicilina' }))
    await user.click(await screen.findByRole('option', { name: 'mg por kilo' }))
    await user.click(within(dialog).getByRole('combobox', { name: 'Vía de Amoxicilina' }))
    await user.click(await screen.findByRole('option', { name: 'Oral' }))
    await user.click(within(dialog).getByRole('button', { name: 'Guardar borrador' }))

    await waitFor(() => expect(calls.some((call) => call.url.endsWith('/pharmacy/prescriptions'))).toBe(true))
    const sent = calls.find((call) => call.url.endsWith('/pharmacy/prescriptions'))?.body
    expect(sent).toMatchObject({ patient_id: 'P1', encounter_id: 'E1', items: [{ medication_id: 'M1', dose_amount: 20, dose_unit: 'mg_kg', route: 'oral' }] })
  })

  it('si el paciente es alérgico pide el motivo y emite con él', async () => {
    const user = userEvent.setup()
    let attempts = 0
    const { calls } = setup([prescription()], {
      issue: (body) => {
        attempts += 1
        if (body['overrides'] === undefined) {
          return json({ title: 'Alergia registrada', detail: 'El paciente tiene una alergia registrada.', code: 'safety_block', conflicts: [{ medication_id: 'M1', medication: 'Amoxicilina', allergy_id: 'A1', substance: 'Penicilina', severity: 'severe' }, { medication_id: 'M1', medication: 'Amoxicilina', contraindication_id: 'C1', condition: 'insuficiencia renal', matched: 'Insuficiencia renal crónica', note: 'Ajustar o evitar.' }] }, 422)
        }
        return json({ data: prescription({ status: 'issued', status_label: 'Emitida', code: 'REC-2027-000001', allergy_overrides: 1 }) })
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Emitir receta' }))

    const dialog = await screen.findByRole('dialog', { name: 'Revisa antes de emitir' })
    expect(within(dialog).getByText(/choca con la alergia a/)).toBeInTheDocument()
    expect(within(dialog).getByText('Insuficiencia renal crónica')).toBeInTheDocument()
    expect(within(dialog).getByText('Ajustar o evitar.')).toBeInTheDocument()
    const confirm = within(dialog).getByRole('button', { name: 'Emitir de todos modos' })
    expect(confirm).toBeDisabled()
    await user.type(within(dialog).getByLabelText('Motivo para Amoxicilina'), 'Beneficio mayor que el riesgo')
    await user.click(confirm)

    await waitFor(() => expect(attempts).toBe(2))
    const issue = calls.filter((call) => call.url.endsWith('/issue')).at(-1)?.body
    expect(issue).toMatchObject({ lock_version: 0, overrides: [{ medication_id: 'M1', reason: 'Beneficio mayor que el riesgo' }] })
  })

  it('una receta emitida se imprime, se modifica y se anula con motivo', async () => {
    const user = userEvent.setup()
    const { calls } = setup([prescription({ status: 'issued', status_label: 'Emitida', code: 'REC-2027-000001', issued_at: '2027-01-20T12:00:00Z' })])
    await screen.findByText('REC-2027-000001')

    await user.click(screen.getByRole('button', { name: 'Imprimir' }))
    expect(printed.html[0]).toContain('REC-2027-000001')
    await user.click(screen.getByRole('button', { name: 'Modificar' }))
    await waitFor(() => expect(calls.some((call) => call.url.endsWith('/revise'))).toBe(true))
    await user.click(screen.getByRole('button', { name: 'Anular' }))
    const dialog = await screen.findByRole('dialog', { name: 'Anular receta' })
    expect(within(dialog).getByRole('button', { name: 'Anular receta' })).toBeDisabled()
    await user.type(within(dialog).getByLabelText('Motivo de la anulación'), 'Error de dosis')
    await user.click(within(dialog).getByRole('button', { name: 'Anular receta' }))
    await waitFor(() => expect(calls.find((call) => call.url.endsWith('/void'))?.body).toEqual({ reason: 'Error de dosis' }))
  })

  it('con la consulta cerrada no se crean ni emiten recetas, pero se pueden consultar', async () => {
    setup([prescription()], { readOnly: true })

    await screen.findByText(/250 mg por toma/)
    expect(screen.queryByRole('button', { name: 'Nueva receta' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Emitir receta' })).not.toBeInTheDocument()
  })
})

describe('buildPrescriptionHtml', () => {
  it('escapa el texto de la persona y marca las recetas anuladas', () => {
    const html = buildPrescriptionHtml(
      prescription({ status: 'void', status_label: 'Anulada', code: 'REC-2027-000001', issued_at: '2027-01-20T12:00:00Z', instructions: '<script>alert(1)</script>' }),
      'Max <b>',
      null,
    )

    expect(html).toContain('RECETA ANULADA')
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('Max &lt;b&gt;')
  })
})
