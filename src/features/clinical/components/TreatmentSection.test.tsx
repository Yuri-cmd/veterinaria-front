import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import type { Prescription, TreatmentHistory } from '../prescriptionsApi'
import { TreatmentSection } from './TreatmentSection'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const AMOXI = { id: 'M1', name: 'Amoxicilina', active_ingredient: 'Amoxicilina', form: 'tablet', concentration: '250 mg', presentation: null, is_controlled: false, is_active: true }

const PRESCRIPTION: Prescription = {
  id: 'R1', code: 'REC-2027-000001', version: 1, replaces_id: null, status: 'issued', status_label: 'Emitida', patient_id: 'P1', encounter_id: 'E1',
  prescriber: { id: 'S1', name: 'Dra. Sofía Martínez' }, weight_kg: 12.5, weight_measured_at: '2027-01-20T10:00:00Z', instructions: null,
  issued_at: '2027-01-20T12:00:00Z', voided_at: null, void_reason: null, lock_version: 1, created_at: '2027-01-20T10:00:00Z', allergy_overrides: 0, warnings: [],
  items: [{ id: 'I1', medication: AMOXI, dose_amount: 20, dose_unit: 'mg_kg', route: 'oral', frequency_hours: 12, duration_days: 7, quantity: null, quantity_unit: null, instructions: null, calculation: { weight_kg: 12.5, per_dose: 250, unit: 'mg' } }],
}

const EMPTY: TreatmentHistory = { dispensations: [], administrations: [] }

const FULL: TreatmentHistory = {
  dispensations: [{ id: 'D1', prescription_item_id: 'I1', quantity: 14, quantity_unit: 'tablet', note: null, dispensed_at: '2027-01-20T13:00:00Z', by: 'Enf. Rosa', voided_at: null, void_reason: null }],
  administrations: [
    { id: 'A1', prescription_item_id: 'I1', status: 'given', status_label: 'Administrada', administered_at: '2027-01-20T14:00:00Z', dose_amount: 250, dose_unit: 'mg', route: 'oral', reason: null, note: null, by: 'Enf. Rosa', voided_at: null, void_reason: null },
    { id: 'A2', prescription_item_id: 'I1', status: 'omitted', status_label: 'Omitida', administered_at: '2027-01-20T02:00:00Z', dose_amount: null, dose_unit: null, route: null, reason: 'Estaba dormido', note: null, by: 'Enf. Rosa', voided_at: '2027-01-20T03:00:00Z', void_reason: 'Registro duplicado' },
  ],
}

const ALL = ['clinical.encounter.view', 'pharmacy.dispensation.record', 'clinical.medication.administer']

function setup(options: { permissions?: string[]; history?: TreatmentHistory; warnings?: { code: string; message: string }[] } = {}) {
  const calls: { url: string; body: Record<string, unknown> | null }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null
      if (url.includes('/auth/me')) return json({ data: makeSession({ permissions: options.permissions ?? ALL }) })
      if (url.endsWith('/treatment')) return json({ data: options.history ?? EMPTY })
      if (url.includes('/pharmacy/dosage-options')) return json({ data: { dose_units_per_kg: ['mg_kg'], dose_units: ['mg', 'tablet'] } })
      if (url.includes('/catalogs/administration_route')) return json({ data: [{ code: 'oral', name: 'Oral' }] })
      if (init?.method === 'POST') {
        calls.push({ url, body })
        return json({ data: FULL, warnings: options.warnings ?? [] }, 201)
      }
      return json({}, 404)
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <TreatmentSection prescription={PRESCRIPTION} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { calls }
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('TreatmentSection', () => {
  it('muestra lo entregado y lo administrado por separado, y las anuladas tachadas con su motivo', async () => {
    setup({ history: FULL })

    expect(await screen.findByText(/Amoxicilina: 14 tableta\(s\)/)).toBeInTheDocument()
    expect(screen.getByText('Entregada')).toBeInTheDocument()
    expect(screen.getByText('Administrada')).toBeInTheDocument()
    expect(screen.getByText(/Amoxicilina: 250 mg/)).toBeInTheDocument()
    expect(screen.getByText('Anulada: Registro duplicado')).toBeInTheDocument()
    // Solo la toma vigente se puede anular.
    expect(screen.getAllByRole('button', { name: /Anular la toma/ })).toHaveLength(1)
  })

  it('sin registros indica que todavía no hay nada, y no marca nada como administrado', async () => {
    setup()

    expect(await screen.findByText('Todavía no se registró ninguna entrega ni toma.')).toBeInTheDocument()
    expect(screen.queryByText('Administrada')).not.toBeInTheDocument()
  })

  it('los botones dependen del permiso: quien solo consulta no registra nada', async () => {
    setup({ permissions: ['clinical.encounter.view'] })

    await screen.findByText('Todavía no se registró ninguna entrega ni toma.')
    expect(screen.queryByRole('button', { name: 'Registrar entrega' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Registrar toma' })).not.toBeInTheDocument()
  })

  it('registra una entrega con su cantidad y unidad', async () => {
    const user = userEvent.setup()
    const { calls } = setup()
    await user.click(await screen.findByRole('button', { name: 'Registrar entrega' }))
    const dialog = await screen.findByRole('dialog')

    expect(within(dialog).getByRole('button', { name: 'Guardar entrega' })).toBeDisabled()
    await user.type(within(dialog).getByLabelText('Cantidad'), '14')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar entrega' }))

    await waitFor(() => expect(calls[0]?.url).toMatch(/\/pharmacy\/prescriptions\/R1\/dispensations$/))
    expect(calls[0]?.body).toMatchObject({ prescription_item_id: 'I1', quantity: 14, quantity_unit: 'tablet' })
  })

  it('registra una toma con la dosis recetada precargada y muestra el aviso que devuelva el servidor', async () => {
    const user = userEvent.setup()
    const { calls } = setup({ warnings: [{ code: 'dose_above_prescribed', message: 'La dosis registrada es mayor que la recetada.' }] })
    await user.click(await screen.findByRole('button', { name: 'Registrar toma' }))
    const dialog = await screen.findByRole('dialog')

    expect(within(dialog).getByText(/Recetado: 250 mg por toma, cada 12 horas/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Dosis dada')).toHaveValue('250')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar toma' }))

    await waitFor(() => expect(calls[0]?.url).toMatch(/\/administrations$/))
    expect(calls[0]?.body).toMatchObject({ prescription_item_id: 'I1', status: 'given', dose_amount: 250, dose_unit: 'mg', route: 'oral' })
    expect(await screen.findByText('La dosis registrada es mayor que la recetada.')).toBeInTheDocument()
  })

  it('una toma omitida pide el motivo y no envía dosis', async () => {
    const user = userEvent.setup()
    const { calls } = setup()
    await user.click(await screen.findByRole('button', { name: 'Registrar toma' }))
    const dialog = await screen.findByRole('dialog')

    await user.click(within(dialog).getByRole('radio', { name: 'Omitida' }))
    expect(within(dialog).queryByLabelText('Dosis dada')).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Guardar toma' })).toBeDisabled()
    await user.type(within(dialog).getByLabelText('Motivo'), 'El paciente vomitó')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar toma' }))

    await waitFor(() => expect(calls[0]?.body).toMatchObject({ status: 'omitted', reason: 'El paciente vomitó', dose_amount: null, dose_unit: null, route: null }))
  })

  it('anular una toma exige el motivo', async () => {
    const user = userEvent.setup()
    const { calls } = setup({ history: FULL })
    await user.click(await screen.findByRole('button', { name: /Anular la toma/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Anular registro de toma' })

    expect(within(dialog).getByRole('button', { name: 'Anular registro' })).toBeDisabled()
    await user.type(within(dialog).getByLabelText('Motivo de la anulación'), 'Paciente equivocado')
    await user.click(within(dialog).getByRole('button', { name: 'Anular registro' }))

    await waitFor(() => expect(calls[0]?.url).toMatch(/\/administrations\/A1\/void$/))
    expect(calls[0]?.body).toEqual({ reason: 'Paciente equivocado' })
  })

  it('anula una entrega mal registrada con su motivo', async () => {
    const { calls } = setup({ history: FULL })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Anular la entrega/ }))
    const form = screen.getByRole('form', { name: 'Anular el registro de la entrega' })
    await user.type(within(form).getByLabelText('Motivo de la anulación'), 'Se entregó a otro tutor')
    await user.click(within(form).getByRole('button', { name: 'Anular registro' }))

    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]).toEqual({ url: expect.stringContaining('/pharmacy/dispensations/D1/void'), body: { reason: 'Se entregó a otro tutor' } })
  })
})
