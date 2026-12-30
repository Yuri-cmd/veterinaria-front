import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'

export type PrescriptionStatus = 'draft' | 'issued' | 'superseded' | 'void'

export interface Medication {
  id: string
  name: string
  active_ingredient: string
  form: string
  concentration: string | null
  presentation: string | null
  is_controlled: boolean
  is_active: boolean
}

export interface PrescriptionItem {
  id: string
  medication: Medication | null
  concentration?: string | null
  dose_amount: number
  dose_unit: string
  route: string
  frequency_hours: number | null
  duration_days: number | null
  quantity: number | null
  quantity_unit: string | null
  instructions: string | null
  calculation: { weight_kg: number | null; per_dose: number; unit: string } | null
}

export interface PrescriptionWarning {
  code: string
  message: string
}

export interface Prescription {
  id: string
  code: string | null
  version: number
  replaces_id: string | null
  status: PrescriptionStatus
  status_label: string
  patient_id: string
  encounter_id: string | null
  prescriber: { id: string; name: string } | null
  weight_kg: number | null
  weight_measured_at: string | null
  instructions: string | null
  issued_at: string | null
  voided_at: string | null
  void_reason: string | null
  lock_version: number
  created_at: string
  allergy_overrides: number
  contraindication_overrides?: number
  items: PrescriptionItem[]
  warnings: PrescriptionWarning[]
}

export interface PrescriptionLineInput {
  medication_id: string
  dose_amount: number
  dose_unit: string
  route: string
  frequency_hours: number | null
  duration_days: number | null
  instructions: string | null
}

/** Un choque al emitir: una alergia registrada o una contraindicación por condición crónica. */
export type SafetyConflict =
  | { medication_id: string; medication: string; allergy_id: string; substance: string; severity: string }
  | { medication_id: string; medication: string; contraindication_id: string; condition: string; matched: string; note: string | null }

export interface DosageOptions {
  dose_units_per_kg: string[]
  dose_units: string[]
}

export interface DoseContext {
  weight_kg: number | null
  weight_measured_at: string | null
  weight_stale: boolean
  /** Aviso por medicamento que el paciente ya no toleró, por id. */
  reactions?: Record<string, string>
  /** Aviso por medicamento contraindicado para este paciente, por id. */
  contraindications?: Record<string, string>
  limits: { medication_id: string; unit: string; max_per_dose: number; max_per_day: number | null }[]
}

const pharmacyKey = ['pharmacy'] as const

/** Etiquetas de las unidades de dosis (los códigos son los del catálogo del sistema). */
export const DOSE_UNIT_LABELS: Record<string, string> = {
  mcg_kg: 'mcg por kilo',
  mg_kg: 'mg por kilo',
  g_kg: 'g por kilo',
  ml_kg: 'ml por kilo',
  iu_kg: 'UI por kilo',
  mcg: 'mcg',
  mg: 'mg',
  g: 'g',
  ml: 'ml',
  iu: 'UI',
  tablet: 'tableta(s)',
  capsule: 'cápsula(s)',
  drop: 'gota(s)',
  puff: 'inhalación(es)',
  ampoule: 'ampolla(s)',
}

export function doseUnitLabel(code: string): string {
  return DOSE_UNIT_LABELS[code] ?? code
}

export function useMedicationSearch(search: string, enabled: boolean) {
  return useQuery({
    queryKey: [...pharmacyKey, 'medications', search],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams()
      if (search.trim() !== '') params.set('search', search.trim())
      return (await apiFetch<{ data: Medication[] }>(`/pharmacy/medications?${params.toString()}`, { signal })).data
    },
    enabled,
  })
}

export function useDosageOptions() {
  return useQuery({
    queryKey: [...pharmacyKey, 'dosage-options'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: DosageOptions }>('/pharmacy/dosage-options', { signal })).data,
    staleTime: Infinity,
  })
}

export function useDoseContext(patientId: string) {
  return useQuery({
    queryKey: [...pharmacyKey, 'dose-context', patientId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: DoseContext }>(`/pharmacy/dose-context?patient_id=${patientId}`, { signal })).data,
  })
}

export function usePrescriptions(patientId: string | null, encounterId: string | null) {
  return useQuery({
    queryKey: [...pharmacyKey, 'prescriptions', patientId, encounterId],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ patient_id: patientId ?? '' })
      if (encounterId) params.set('encounter_id', encounterId)
      return (await apiFetch<{ data: Prescription[] }>(`/pharmacy/prescriptions?${params.toString()}`, { signal })).data
    },
    enabled: patientId !== null,
  })
}

export interface IssueInput {
  lockVersion: number
  overrides?: { medication_id: string; reason: string }[]
}

export function usePrescriptionMutations(patientId: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...pharmacyKey, 'prescriptions'] })
  const unwrap = async (promise: Promise<{ data: Prescription }>) => (await promise).data

  return {
    create: useMutation({
      mutationFn: (input: { encounterId: string | null; instructions: string | null; items: PrescriptionLineInput[] }) =>
        unwrap(
          apiFetch<{ data: Prescription }>('/pharmacy/prescriptions', {
            method: 'POST',
            body: { patient_id: patientId, encounter_id: input.encounterId, instructions: input.instructions, items: input.items },
          }),
        ),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: (input: { id: string; lockVersion: number; instructions: string | null; items: PrescriptionLineInput[] }) =>
        unwrap(
          apiFetch<{ data: Prescription }>(`/pharmacy/prescriptions/${input.id}`, {
            method: 'PATCH',
            body: { lock_version: input.lockVersion, instructions: input.instructions, items: input.items },
          }),
        ),
      onSuccess: refresh,
    }),
    discard: useMutation({
      mutationFn: async (id: string) => {
        await apiFetch(`/pharmacy/prescriptions/${id}`, { method: 'DELETE' })
      },
      onSuccess: refresh,
    }),
    issue: useMutation({
      mutationFn: (input: IssueInput & { id: string }) =>
        unwrap(
          apiFetch<{ data: Prescription }>(`/pharmacy/prescriptions/${input.id}/issue`, {
            method: 'POST',
            body: { lock_version: input.lockVersion, ...(input.overrides && input.overrides.length > 0 ? { overrides: input.overrides } : {}) },
          }),
        ),
      onSuccess: refresh,
    }),
    revise: useMutation({
      mutationFn: (id: string) => unwrap(apiFetch<{ data: Prescription }>(`/pharmacy/prescriptions/${id}/revise`, { method: 'POST' })),
      onSuccess: refresh,
    }),
    void: useMutation({
      mutationFn: (input: { id: string; reason: string }) =>
        unwrap(apiFetch<{ data: Prescription }>(`/pharmacy/prescriptions/${input.id}/void`, { method: 'POST', body: { reason: input.reason } })),
      onSuccess: refresh,
    }),
  }
}

/** Choques que devolvió el servidor al intentar emitir (código `safety_block`). */
export function safetyConflicts(error: unknown): SafetyConflict[] {
  if (!(error instanceof ApiError) || error.code !== 'safety_block') return []
  const conflicts = error.extensions['conflicts']
  return Array.isArray(conflicts) ? (conflicts as SafetyConflict[]) : []
}

export interface Dispensation {
  id: string
  prescription_item_id: string
  quantity: number
  quantity_unit: string
  note: string | null
  dispensed_at: string
  by: string | null
  voided_at: string | null
  void_reason: string | null
}

export type AdministrationStatus = 'given' | 'omitted' | 'refused'

export interface Administration {
  id: string
  prescription_item_id: string
  status: AdministrationStatus
  status_label: string
  administered_at: string
  dose_amount: number | null
  dose_unit: string | null
  route: string | null
  reason: string | null
  note: string | null
  by: string | null
  voided_at: string | null
  void_reason: string | null
}

export interface TreatmentHistory {
  dispensations: Dispensation[]
  administrations: Administration[]
}

export interface DispenseInput {
  prescription_item_id: string
  quantity: number
  quantity_unit: string
  note: string | null
}

export interface AdministerInput {
  prescription_item_id: string
  status: AdministrationStatus
  administered_at: string | null
  dose_amount: number | null
  dose_unit: string | null
  route: string | null
  reason: string | null
}

/** Entregas y tomas de una receta emitida. Lo recetado, lo entregado y lo administrado se registran por separado. */
export function useTreatment(prescriptionId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...pharmacyKey, 'treatment', prescriptionId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: TreatmentHistory }>(`/pharmacy/prescriptions/${prescriptionId}/treatment`, { signal })).data,
    enabled,
  })
}

export function useTreatmentMutations(prescriptionId: string) {
  const queryClient = useQueryClient()
  const store = (history: TreatmentHistory) => queryClient.setQueryData([...pharmacyKey, 'treatment', prescriptionId], history)

  return {
    dispense: useMutation({
      mutationFn: async (input: DispenseInput) =>
        (await apiFetch<{ data: TreatmentHistory }>(`/pharmacy/prescriptions/${prescriptionId}/dispensations`, { method: 'POST', body: input })).data,
      onSuccess: store,
    }),
    administer: useMutation({
      mutationFn: async (input: AdministerInput) =>
        await apiFetch<{ data: TreatmentHistory; warnings: PrescriptionWarning[] }>(`/pharmacy/prescriptions/${prescriptionId}/administrations`, { method: 'POST', body: input }),
      onSuccess: (response) => store(response.data),
    }),
    voidDispensation: useMutation({
      mutationFn: async (input: { id: string; reason: string }) =>
        (await apiFetch<{ data: TreatmentHistory }>(`/pharmacy/dispensations/${input.id}/void`, { method: 'POST', body: { reason: input.reason } })).data,
      onSuccess: store,
    }),
    voidAdministration: useMutation({
      mutationFn: async (input: { id: string; reason: string }) =>
        (await apiFetch<{ data: TreatmentHistory }>(`/pharmacy/administrations/${input.id}/void`, { method: 'POST', body: { reason: input.reason } })).data,
      onSuccess: store,
    }),
  }
}
