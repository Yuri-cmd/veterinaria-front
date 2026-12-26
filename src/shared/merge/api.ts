import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../api'

export type MergeEntity = 'client' | 'patient'

export interface MergeLog {
  id: string
  entity: MergeEntity
  survivor_id: string
  merged_id: string
  merged_label: string | null
  reason: string
  /** Cuántas filas se movieron, por tabla. */
  moved: Record<string, number>
  created_at: string
  undone: boolean
  undone_at: string | null
}

const mergeKey = ['merges'] as const

/** Fusiones en las que participó un registro (como el que sobrevive o como el fusionado). */
export function useMergeHistory(entity: MergeEntity, recordId: string, enabled = true) {
  return useQuery({
    queryKey: [...mergeKey, entity, recordId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: MergeLog[] }>(`/merges?entity=${entity}&record=${recordId}`, { signal })).data,
    enabled,
  })
}

export function useMergeMutations() {
  const client = useQueryClient()
  // Una fusión cambia titulares, citas, admisiones y listados: se vuelve a pedir todo lo que dependa de ellos.
  const refresh = () => client.invalidateQueries()
  const path = (entity: MergeEntity) => (entity === 'client' ? 'clients' : 'patients')

  const merge = useMutation({
    mutationFn: (input: { entity: MergeEntity; survivorId: string; sourceId: string; reason: string }) =>
      apiFetch<{ data: MergeLog }>(`/${path(input.entity)}/${input.survivorId}/merge`, { method: 'POST', body: { source_id: input.sourceId, reason: input.reason } }).then((response) => response.data),
    onSuccess: refresh,
  })
  const undo = useMutation({
    mutationFn: (id: string) => apiFetch<{ data: MergeLog }>(`/merges/${id}/undo`, { method: 'POST' }).then((response) => response.data),
    onSuccess: refresh,
  })

  return { merge, undo }
}

export function mergeMessage(error: unknown): string | null {
  if (!(error instanceof ApiError)) return error ? 'No se pudo completar. Inténtalo de nuevo.' : null
  if (error.status === 422) return null
  return error.message
}

/** Nombre claro de lo que se movió, para el resumen de una fusión. */
export const MOVED_LABEL: Record<string, string> = {
  patient_owners: 'vínculos con pacientes',
  appointments: 'citas',
  admissions: 'admisiones',
  client_contacts: 'contactos',
  client_addresses: 'direcciones',
  vital_signs: 'signos vitales',
  patient_weights: 'pesos',
  patient_history_items: 'antecedentes',
  patient_allergies: 'alergias',
  patient_alerts: 'avisos',
}
