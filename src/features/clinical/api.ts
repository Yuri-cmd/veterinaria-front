import type { AdverseReaction } from './reactionsApi'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'

export type EncounterStatus = 'draft' | 'closed'
export type ExamStatus = 'normal' | 'abnormal' | 'not_evaluated'
export type ExamSource = 'reported' | 'observed'

export interface ExamEntry {
  status: ExamStatus
  source: ExamSource
  finding: string | null
}

export interface EncounterSummary {
  id: string
  code: string
  status: EncounterStatus
  status_label: string
  kind: string
  kind_label: string
  patient: { id: string; name: string | null; code: string | null; species: string | null } | null
  client: { id: string; name: string | null } | null
  staff: { id: string; name: string | null } | null
  reason: string | null
  occurred_at: string
  recorded_at: string
  is_late: boolean
  closed_at: string | null
  lock_version: number
}

export interface Addendum {
  id: string
  reason: string
  body: string
  author: string | null
  created_at: string
}

export type DiagnosisKind = 'presumptive' | 'differential' | 'confirmed'

export interface Diagnosis {
  id: string
  name: string
  synonyms: string[]
  classification: string
  classification_label: string
  species: string[]
  is_zoonotic: boolean
  risk: 'low' | 'medium' | 'high'
  risk_label: string
  is_active: boolean
  replaced_by: string | null
}

export interface EncounterDiagnosis {
  id: string
  type: DiagnosisKind
  type_label: string
  is_primary: boolean
  note: string | null
  diagnosis: Diagnosis
}

export interface PatientProblem {
  id: string
  status: 'active' | 'resolved'
  status_label: string
  onset_date: string
  resolved_on: string | null
  source_encounter_id: string | null
  diagnosis: Diagnosis
}

export interface VitalReading {
  id: string
  source: 'consulta' | 'triaje'
  measured_at: string
  weight_kg: number | null
  temperature_c: number | null
  heart_rate: number | null
  respiratory_rate: number | null
  bp_systolic: number | null
  bp_diastolic: number | null
  spo2: number | null
  note: string | null
}

export type VitalsInput = Partial<Record<'weight_kg' | 'temperature_c' | 'heart_rate' | 'respiratory_rate' | 'bp_systolic' | 'bp_diastolic' | 'spo2', number>> & { note?: string }

export interface Encounter extends EncounterSummary {
  forms?: ExtraForm[]
  copied: { code: string | null; fields: string[] } | null
  admission: { id: string; code: string } | null
  late_reason: string | null
  reported_by: string | null
  anamnesis: Record<string, string | null>
  /** Clave `sección.ítem`, por ejemplo `system.cardiovascular`. */
  exam: Record<string, ExamEntry>
  assessment: string | null
  severity: string | null
  prognosis: string | null
  plan: string | null
  restricted_note: string | null
  has_restricted_note: boolean
  closing_summary: string | null
  addenda: Addendum[]
  diagnoses: EncounterDiagnosis[]
  vitals: VitalReading[]
  /** Lo que falta para poder cerrar, en frases listas para mostrar. */
  missing: string[]
}

export interface EncounterFormDefinition {
  kinds: Record<string, string>
  general: Record<string, string>
  systems: Record<string, string>
  anamnesis: Record<string, string>
  statuses: Record<ExamStatus, string>
  sources: Record<ExamSource, string>
  severities: Record<string, string>
  prognoses: Record<string, string>
  reporters: Record<string, string>
}

/** Lo que se envía al guardar: solo los campos que cambiaron más el examen tocado. */
export interface EncounterPatch {
  fields: Record<string, string | null>
  exam: Record<string, Partial<ExamEntry>>
  /** Respuestas a los campos adicionales, por «formulario.campo»; vacío borra la respuesta. */
  answers: Record<string, string>
}

export interface ExtraField {
  key: string
  label: string
  type: 'text' | 'number' | 'choice' | 'yesno'
  unit: string | null
  options: string[]
  required: boolean
  value: string | null
}

export interface ExtraForm {
  id: string
  name: string
  fields: ExtraField[]
}

const clinicalKey = ['clinical'] as const
const encounterKey = (id: string) => [...clinicalKey, 'encounter', id] as const

export function useEncounterForm() {
  return useQuery({
    queryKey: [...clinicalKey, 'form'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: EncounterFormDefinition }>('/clinical/encounter-form', { signal })).data,
    staleTime: 10 * 60_000,
  })
}

export function useEncounters(status: EncounterStatus | 'all', patientId: string | null = null) {
  return useQuery({
    queryKey: [...clinicalKey, 'list', status, patientId],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams()
      if (status !== 'all') params.set('status', status)
      if (patientId) params.set('patient_id', patientId)
      return (await apiFetch<{ data: EncounterSummary[] }>(`/clinical/encounters?${params.toString()}`, { signal })).data
    },
  })
}

export function useEncounter(id: string | null) {
  return useQuery({
    queryKey: encounterKey(id ?? ''),
    queryFn: async ({ signal }) => (await apiFetch<{ data: Encounter }>(`/clinical/encounters/${id}`, { signal })).data,
    enabled: id !== null,
  })
}

export function useEncounterMutations(id: string | null) {
  const queryClient = useQueryClient()
  const store = (encounter: Encounter) => {
    queryClient.setQueryData(encounterKey(encounter.id), encounter)
    void queryClient.invalidateQueries({ queryKey: [...clinicalKey, 'list'] })
  }

  return {
    open: useMutation({
      mutationFn: async (input: { admission_id?: string; patient_id?: string }) =>
        (await apiFetch<{ data: Encounter }>('/clinical/encounters', { method: 'POST', body: input })).data,
      onSuccess: store,
    }),
    save: useMutation({
      mutationFn: async ({ lockVersion, patch }: { lockVersion: number; patch: EncounterPatch }) =>
        (
          await apiFetch<{ data: Encounter }>(`/clinical/encounters/${id}`, {
            method: 'PATCH',
            body: {
              lock_version: lockVersion,
              ...patch.fields,
              ...(Object.keys(patch.exam).length > 0 ? { exam: patch.exam } : {}),
              ...(Object.keys(patch.answers).length > 0 ? { fields: patch.answers } : {}),
            },
          })
        ).data,
      onSuccess: store,
    }),
    allNormal: useMutation({
      mutationFn: async (lockVersion: number) =>
        (await apiFetch<{ data: Encounter }>(`/clinical/encounters/${id}/all-normal`, { method: 'POST', body: { lock_version: lockVersion } })).data,
      onSuccess: store,
    }),
    copyPrevious: useMutation({
      mutationFn: async (lockVersion: number) =>
        (await apiFetch<{ data: Encounter }>(`/clinical/encounters/${id}/copy-previous`, { method: 'POST', body: { lock_version: lockVersion } })).data,
      onSuccess: store,
    }),
    close: useMutation({
      mutationFn: async ({ lockVersion, summary }: { lockVersion: number; summary: string }) =>
        (
          await apiFetch<{ data: Encounter }>(`/clinical/encounters/${id}/close`, {
            method: 'POST',
            body: { lock_version: lockVersion, closing_summary: summary },
          })
        ).data,
      onSuccess: store,
    }),
    vitals: useMutation({
      mutationFn: async (input: VitalsInput) =>
        (await apiFetch<{ data: Encounter }>(`/clinical/encounters/${id}/vitals`, { method: 'POST', body: input })).data,
      onSuccess: store,
    }),
    addDiagnosis: useMutation({
      mutationFn: async (input: { diagnosis_id: string; type: DiagnosisKind; note?: string; is_primary?: boolean }) =>
        (await apiFetch<{ data: Encounter }>(`/clinical/encounters/${id}/diagnoses`, { method: 'POST', body: input })).data,
      onSuccess: (encounter) => {
        store(encounter)
        void queryClient.invalidateQueries({ queryKey: [...clinicalKey, 'problems'] })
      },
    }),
    changeDiagnosis: useMutation({
      mutationFn: async ({ row, ...input }: { row: string; type?: DiagnosisKind; is_primary?: boolean }) =>
        (await apiFetch<{ data: Encounter }>(`/clinical/encounters/${id}/diagnoses/${row}`, { method: 'PATCH', body: input })).data,
      onSuccess: (encounter) => {
        store(encounter)
        void queryClient.invalidateQueries({ queryKey: [...clinicalKey, 'problems'] })
      },
    }),
    removeDiagnosis: useMutation({
      mutationFn: async (row: string) =>
        (await apiFetch<{ data: Encounter }>(`/clinical/encounters/${id}/diagnoses/${row}`, { method: 'DELETE' })).data,
      onSuccess: (encounter) => {
        store(encounter)
        void queryClient.invalidateQueries({ queryKey: [...clinicalKey, 'problems'] })
      },
    }),
    addendum: useMutation({
      mutationFn: async (input: { reason: string; body: string }) =>
        (await apiFetch<{ data: Encounter }>(`/clinical/encounters/${id}/addenda`, { method: 'POST', body: input })).data,
      onSuccess: store,
    }),
  }
}

/** Diagnósticos del catálogo que aplican a la especie, con búsqueda por nombre o sinónimo. */
export function useDiagnosisSearch(search: string, species: string | null, enabled: boolean) {
  return useQuery({
    queryKey: [...clinicalKey, 'diagnoses', search, species],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams()
      if (search.trim() !== '') params.set('search', search.trim())
      if (species) params.set('species', species)
      return (await apiFetch<{ data: Diagnosis[] }>(`/clinical/diagnoses?${params.toString()}`, { signal })).data
    },
    enabled,
  })
}

export interface HistoryFilters {
  kind: string
  status: string
  from: string
  to: string
  diagnosis: string
  staff_id: string
}

export interface HistoryEncounter {
  id: string
  code: string
  status: EncounterStatus
  status_label: string
  kind: string
  kind_label: string
  occurred_at: string
  is_late: boolean
  staff: string | null
  reason: string | null
  severity: string | null
  diagnoses: { id: string; name: string; type: DiagnosisKind; type_label: string; is_primary: boolean }[]
}

export interface ActiveMedication {
  prescription_id: string
  prescription_code: string | null
  item_id: string
  medication: string | null
  dose_amount: number
  dose_unit: string
  route: string
  frequency_hours: number | null
  duration_days: number | null
  prescriber: string | null
  started_at: string
  ends_at: string | null
  last_administration: { status: string; status_label: string; at: string } | null
}

export interface HistoryPrescription {
  id: string
  code: string | null
  version: number
  status: string
  status_label: string
  occurred_at: string
  encounter_id: string | null
  staff: string | null
  medications: string[]
}

export interface HistoryDocument {
  id: string
  code: string | null
  title: string
  status: string
  status_label: string
  occurred_at: string
}

export interface ExportedPrescription {
  code: string | null
  version: number
  issued_at: string
  prescriber: string | null
  items: { medication: string | null; dose_amount: number; dose_unit: string; route: string; frequency_hours: number | null; duration_days: number | null; instructions: string | null }[]
}

export interface PatientHistory {
  patient: { id: string; name: string | null; code: string | null; species: string | null; status: string }
  total: number
  staff_options: { id: string; name: string }[]
  latest_vitals: VitalReading | null
  active_medications: ActiveMedication[]
  adverse_reactions?: AdverseReaction[]
  prescriptions: HistoryPrescription[]
  documents?: HistoryDocument[]
  weights: { id: string; measured_at: string; weight_kg: number }[]
  encounters: HistoryEncounter[]
}

/** Historia clínica de un paciente: consultas con filtros, últimos signos vitales y curva de peso. */
export function usePatientHistory(patientId: string | null, filters: HistoryFilters) {
  return useQuery({
    queryKey: [...clinicalKey, 'history', patientId, filters],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams()
      for (const [name, value] of Object.entries(filters)) if (value.trim() !== '') params.set(name, value.trim())
      return (await apiFetch<{ data: PatientHistory }>(`/clinical/patients/${patientId}/history?${params.toString()}`, { signal })).data
    },
    enabled: patientId !== null,
    placeholderData: (previous) => previous,
  })
}

export interface HistoryExport {
  patient: { id: string; name: string | null; code: string | null; species: string | null; breed: string | null; sex: string | null }
  generated_at: string
  generated_by: string | null
  reason: string
  encounters: Encounter[]
  prescriptions?: ExportedPrescription[]
}

/** Pide los datos para imprimir la historia. El motivo queda en el registro de accesos. */
export function useHistoryExport(patientId: string) {
  return useMutation({
    mutationFn: async (reason: string) =>
      (await apiFetch<{ data: HistoryExport }>(`/clinical/patients/${patientId}/history/export`, { method: 'POST', body: { reason } })).data,
  })
}

export function usePatientProblems(patientId: string | null) {
  return useQuery({
    queryKey: [...clinicalKey, 'problems', patientId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: PatientProblem[] }>(`/clinical/patients/${patientId}/problems`, { signal })).data,
    enabled: patientId !== null,
  })
}

export function useProblemMutations(patientId: string | null) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...clinicalKey, 'problems', patientId] })

  return {
    resolve: useMutation({
      mutationFn: async (id: string) => (await apiFetch<{ data: PatientProblem }>(`/clinical/problems/${id}/resolve`, { method: 'POST' })).data,
      onSuccess: refresh,
    }),
    reopen: useMutation({
      mutationFn: async (id: string) => (await apiFetch<{ data: PatientProblem }>(`/clinical/problems/${id}/reopen`, { method: 'POST' })).data,
      onSuccess: refresh,
    }),
  }
}

export function isConflict(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409
}

/** Mensaje para quien atiende; los errores de validación se muestran junto a cada campo. */
export function clinicalMessage(error: unknown): string | null {
  if (!error) return null
  if (!(error instanceof ApiError)) return 'No se pudo completar la acción. Inténtalo de nuevo.'
  if (error.status === 422) {
    const close = error.errors['close']
    return close && close.length > 0 ? null : (error.errors['admission_id']?.[0] ?? error.message)
  }
  return error.message
}

export function closeBlockers(error: unknown): string[] {
  return error instanceof ApiError && error.status === 422 ? (error.errors['close'] ?? []) : []
}
