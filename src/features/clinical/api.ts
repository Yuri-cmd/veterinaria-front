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
  patient: { id: string; name: string | null; code: string | null } | null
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

export interface Encounter extends EncounterSummary {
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
            body: { lock_version: lockVersion, ...patch.fields, ...(Object.keys(patch.exam).length > 0 ? { exam: patch.exam } : {}) },
          })
        ).data,
      onSuccess: store,
    }),
    allNormal: useMutation({
      mutationFn: async (lockVersion: number) =>
        (await apiFetch<{ data: Encounter }>(`/clinical/encounters/${id}/all-normal`, { method: 'POST', body: { lock_version: lockVersion } })).data,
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
    addendum: useMutation({
      mutationFn: async (input: { reason: string; body: string }) =>
        (await apiFetch<{ data: Encounter }>(`/clinical/encounters/${id}/addenda`, { method: 'POST', body: input })).data,
      onSuccess: store,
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
