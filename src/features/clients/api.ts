import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'

export type ClientKind = 'person' | 'company'
export type ClientStatus = 'active' | 'inactive' | 'merged'
export type ContactType = 'phone' | 'whatsapp' | 'email'
export type Channel = 'phone' | 'whatsapp' | 'email' | 'sms'

export interface ClientSummary {
  id: string
  kind: ClientKind
  full_name: string
  trade_name: string | null
  document_type: string
  document_number: string
  status: ClientStatus
  primary_phone: string | null
  primary_email: string | null
}

export interface ContactInput {
  type: ContactType
  value: string
  label?: string | null
  is_primary?: boolean
}

export interface AddressInput {
  label?: string | null
  line: string
  ubigeo_code?: string | null
  reference?: string | null
  is_primary?: boolean
}

export interface Client extends Omit<ClientSummary, 'primary_phone' | 'primary_email'> {
  preferred_channel: Channel | null
  preferred_schedule: string | null
  operational_opt_in: boolean
  marketing_opt_in: boolean
  marketing_opt_in_at: string | null
  contacts: (ContactInput & { id: string; normalized_value: string; is_primary: boolean })[]
  addresses: (AddressInput & { id: string; is_primary: boolean })[]
  lock_version: number
}

export interface ClientInput {
  kind: ClientKind
  full_name: string
  trade_name: string | null
  document_type: string
  document_number: string
  preferred_channel: Channel | null
  preferred_schedule: string | null
  operational_opt_in: boolean
  marketing_opt_in: boolean
  contacts: ContactInput[]
  addresses: AddressInput[]
  status?: ClientStatus
}

export interface DuplicateCandidate {
  id: string
  full_name: string
  document_type: string
  document_number: string
  status: ClientStatus
  /** Por qué se parece: mismo documento, mismo teléfono o correo, o el mismo nombre. */
  reasons: ('document' | 'contact' | 'name')[]
}

interface Page<T> {
  data: T[]
  links: { next: string | null; prev: string | null }
}

const clientsKey = ['clients'] as const

export function useClients(text: string, status: ClientStatus | 'all', page: number) {
  const query = new URLSearchParams({ status, page: String(page) })
  if (text.trim() !== '') query.set('q', text.trim())

  return useQuery({
    queryKey: [...clientsKey, 'list', text.trim(), status, page],
    queryFn: ({ signal }) => apiFetch<Page<ClientSummary>>(`/clients?${query.toString()}`, { signal }),
    placeholderData: keepPreviousData,
  })
}

export function useClient(id: string | null) {
  return useQuery({
    queryKey: [...clientsKey, 'detail', id],
    queryFn: async ({ signal }) => (await apiFetch<{ data: Client }>(`/clients/${id}`, { signal })).data,
    enabled: id !== null,
  })
}

// ── Historial del cliente ───────────────────────────────────────────────────────────────────────────────────────

export interface ClientHistoryPet {
  patient_id: string
  name: string
  code: string
  species: string
  status: string
  relationship: string
  is_primary: boolean
  link_status: 'active' | 'scheduled' | 'ended'
}

export interface ClientHistoryAppointment {
  id: string
  code: string
  starts_at: string
  status: string
  status_label: string
  patient: string
  service: string | null
}

export interface ClientHistoryMessage {
  id: string
  template: string
  channel: string
  status: 'queued' | 'sent' | 'failed' | 'suppressed' | 'cancelled'
  status_label: string
  reason: string | null
  is_manual: boolean
  at: string
}

export interface ClientHistoryConsentChange {
  at: string
  by: string | null
  changes: { field: string; label: string; from: boolean | string | null; to: boolean | string | null }[]
}

export interface ClientHistoryPrivacy {
  id: string
  code: string
  type_label: string
  status: string
  status_label: string
  due_on: string
  overdue: boolean
}

export interface ClientHistory {
  /** `null` cuando quien consulta no tiene el permiso del módulo dueño del dato. */
  pets: ClientHistoryPet[] | null
  appointments: ClientHistoryAppointment[] | null
  communications: ClientHistoryMessage[]
  /** Solicitudes de datos personales; `null` si quien consulta no puede verlas. */
  privacy_requests: ClientHistoryPrivacy[] | null
  consents: {
    current: { operational_opt_in: boolean; marketing_opt_in: boolean; marketing_opt_in_at: string | null; preferred_channel: string | null }
    changes: ClientHistoryConsentChange[]
  }
}

export function useClientHistory(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [...clientsKey, 'history', id],
    queryFn: async ({ signal }) => (await apiFetch<{ data: ClientHistory }>(`/clients/${id}/history`, { signal })).data,
    enabled,
  })
}

/** Posibles duplicados mientras se escribe (se consulta al tener nombre de 3 letras o más). */
export function useDuplicateCheck(input: { full_name: string; document_type: string; document_number: string; contacts: ContactInput[]; ignore_id?: string }) {
  const enabled = input.full_name.trim().length >= 3
  return useQuery({
    queryKey: [...clientsKey, 'duplicates', input],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: DuplicateCandidate[] }>('/clients/duplicate-check', { method: 'POST', body: input, signal })).data,
    enabled,
    staleTime: 10_000,
  })
}

export function useClientMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: clientsKey })

  return {
    create: useMutation({
      mutationFn: async ({ input, acknowledgeDuplicates }: { input: ClientInput; acknowledgeDuplicates: boolean }) =>
        (await apiFetch<{ data: Client }>('/clients', { method: 'POST', body: { ...input, ...(acknowledgeDuplicates ? { acknowledge_duplicates: true } : {}) } })).data,
      onSettled: refresh,
    }),
    update: useMutation({
      mutationFn: async ({ id, input, lockVersion }: { id: string; input: Partial<ClientInput>; lockVersion: number }) =>
        (await apiFetch<{ data: Client }>(`/clients/${id}`, { method: 'PUT', body: { ...input, lock_version: lockVersion } })).data,
      onSettled: refresh,
    }),
  }
}

/** Candidatos que el servidor devuelve al rechazar un alta por posibles duplicados (409 `possible_duplicates`). */
export function duplicatesOf(error: unknown): DuplicateCandidate[] {
  if (!(error instanceof ApiError) || error.code !== 'possible_duplicates') return []
  return (error.extensions.candidates as DuplicateCandidate[] | undefined) ?? []
}

/** Errores de validación (422) por campo; vacío para cualquier otro error. */
export function clientFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.status !== 422) return {}
  return Object.fromEntries(Object.entries(error.errors).map(([field, messages]) => [field, messages[0] ?? '']))
}

/** Mensaje general: el de conflicto de versión, el del servidor o uno genérico. Los 422 y los duplicados se muestran aparte. */
export function clientMessage(error: unknown): string | null {
  if (!error) return null
  if (!(error instanceof ApiError)) return 'No se pudo guardar. Inténtalo de nuevo.'
  if (error.status === 422 || error.code === 'possible_duplicates') return null
  if (error.status === 409) return 'Otra persona cambió este cliente. Se actualizó la ficha; revisa y vuelve a intentarlo.'
  return error.message
}
