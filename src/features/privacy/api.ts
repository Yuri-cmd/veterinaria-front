import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'

export type PrivacyType = 'access' | 'rectification' | 'cancellation' | 'opposition'
export type PrivacyStatus = 'received' | 'in_review' | 'fulfilled' | 'rejected' | 'withdrawn'
export type PrivacyChannel = 'in_person' | 'email' | 'letter' | 'web' | 'other'
export type IdentityCheck = 'document_seen' | 'callback' | 'other'
export type PrivacyState = 'open' | 'closed' | 'all'

export interface PrivacyRequest {
  id: string
  code: string
  type: PrivacyType
  type_label: string
  channel: PrivacyChannel
  received_on: string
  due_on: string
  /** Días hábiles que quedan (negativo si ya venció); nulo si la solicitud se cerró. */
  days_left: number | null
  overdue: boolean
  status: PrivacyStatus
  status_label: string
  client: { id: string; name: string; document: string } | null
  requester_name: string | null
  detail: string
  identity_check: IdentityCheck
  resolution: string | null
  resolved_at: string | null
  resolved_by: string | null
  created_at: string | null
  lock_version: number
}

export interface PrivacyTypeOption {
  code: PrivacyType
  name: string
  term_days: number
}

export interface PrivacyInput {
  client_id: string
  type: PrivacyType
  channel: PrivacyChannel
  received_on: string
  requester_name?: string | null
  detail: string
  identity_check: IdentityCheck
}

const privacyKey = ['privacy-requests'] as const

export function usePrivacyTypes() {
  return useQuery({
    queryKey: [...privacyKey, 'types'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: PrivacyTypeOption[] }>('/privacy-requests/types', { signal })).data,
    staleTime: 5 * 60_000,
  })
}

export function usePrivacyRequests(state: PrivacyState, clientId: string | null, page: number) {
  return useQuery({
    queryKey: [...privacyKey, 'list', state, clientId, page],
    queryFn: async ({ signal }) =>
      apiFetch<{ data: PrivacyRequest[]; links: { next: string | null; prev: string | null } }>(
        `/privacy-requests?state=${state}&page=${page}${clientId ? `&client_id=${clientId}` : ''}`,
        { signal },
      ),
    placeholderData: keepPreviousData,
  })
}

export function usePrivacyRequest(id: string | null) {
  return useQuery({
    queryKey: [...privacyKey, 'detail', id],
    queryFn: async ({ signal }) => (await apiFetch<{ data: PrivacyRequest }>(`/privacy-requests/${id}`, { signal })).data,
    enabled: id !== null,
  })
}

export function usePrivacyMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: privacyKey })

  return {
    create: useMutation({
      mutationFn: async (input: PrivacyInput) => (await apiFetch<{ data: PrivacyRequest }>('/privacy-requests', { method: 'POST', body: input })).data,
      onSettled: refresh,
    }),
    transition: useMutation({
      mutationFn: async ({ request, to, resolution }: { request: PrivacyRequest; to: PrivacyStatus; resolution?: string }) =>
        (
          await apiFetch<{ data: PrivacyRequest }>(`/privacy-requests/${request.id}/status`, {
            method: 'POST',
            body: { to, resolution: resolution ?? null, lock_version: request.lock_version },
          })
        ).data,
      onSettled: refresh,
    }),
  }
}

export function privacyFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.status !== 422) return {}
  return Object.fromEntries(Object.entries(error.errors).map(([field, messages]) => [field, messages[0] ?? '']))
}

export function privacyMessage(error: unknown): string | null {
  if (!error) return null
  if (!(error instanceof ApiError)) return 'No se pudo guardar. Inténtalo de nuevo.'
  if (error.status === 422) return null
  if (error.status === 409) return 'Otra persona cambió esta solicitud. Se actualizó; revisa y vuelve a intentarlo.'
  return error.message
}
