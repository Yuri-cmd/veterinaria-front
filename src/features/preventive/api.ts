import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'

export type ProductKind = 'vaccine' | 'deworming_internal' | 'deworming_external'

export interface Protocol {
  id: string
  product_id: string
  name: string
  species: string
  min_age_weeks: number | null
  series_doses: number
  dose_interval_days: number | null
  booster_interval_days: number | null
  condition_note: string | null
  is_active: boolean
}

export interface Product {
  id: string
  name: string
  kind: ProductKind
  kind_label: string
  species: string[]
  manufacturer: string | null
  route: string | null
  is_active: boolean
  protocols: Protocol[]
}

export interface Reaction {
  id: string
  severity: string
  description: string
  management: string | null
  occurred_on: string
}

export interface Application {
  id: string
  product_id: string
  product_name: string
  kind_label: string
  applied_on: string
  dose_number: number
  dose: string | null
  route: string | null
  site: string | null
  lot: string | null
  is_external: boolean
  professional: string | null
  notes: string | null
  voided: boolean
  void_reason: string | null
  reactions: Reaction[]
}

export interface Schedule {
  id: string
  product_id: string
  product_name: string
  due_on: string
  confirmed: boolean
  reason: string | null
}

export interface PreventiveRecord {
  patient: { id: string; name: string; code: string; species: string; deceased: boolean }
  applications: Application[]
  schedules: Schedule[]
}

export interface DueItem extends Schedule {
  overdue: boolean
  reminder?: { status: 'queued' | 'sent' | 'failed' | 'suppressed' | 'cancelled'; label: string } | null
  patient: { id: string; name: string; code: string }
  owner: { name: string; phone: string | null } | null
}

export interface ApplicationInput {
  patient_id: string
  product_id: string
  protocol_id: string | null
  applied_on: string
  lot: string | null
  expires_on: string | null
  dose: string | null
  route: string | null
  site: string | null
  is_external: boolean
  notes: string | null
  next_due_on: string | null
  acknowledge_reaction: boolean
}

const key = ['preventive'] as const

export const cardUrl = (patientId: string) => `/api/v1/preventive/patients/${patientId}/card`

export function preventiveMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudo completar la operación. Inténtalo de nuevo.'
}

export function usePreventiveRecord(patientId: string | null) {
  return useQuery({
    queryKey: [...key, 'record', patientId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: PreventiveRecord }>(`/preventive/patients/${patientId ?? ''}`, { signal })).data,
    enabled: patientId !== null,
  })
}

export function useDue(days: number, enabled: boolean) {
  return useQuery({
    queryKey: [...key, 'due', days],
    queryFn: async ({ signal }) => (await apiFetch<{ data: DueItem[] }>(`/preventive/due?days=${days}`, { signal })).data,
    enabled,
  })
}

export function useProducts() {
  return useQuery({
    queryKey: [...key, 'products'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: Product[] }>('/preventive/products', { signal })).data,
  })
}

export function usePreventiveMutations() {
  const queryClient = useQueryClient()
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: key })
  const send = async (path: string, body: unknown, method: 'POST' | 'PATCH' = 'POST') => {
    await apiFetch(path, { method, body })
  }

  return {
    apply: useMutation({ mutationFn: (input: ApplicationInput) => send('/preventive/applications', input), onSuccess }),
    voidApplication: useMutation({ mutationFn: (input: { id: string; reason: string }) => send(`/preventive/applications/${input.id}/void`, { reason: input.reason }), onSuccess }),
    react: useMutation({
      mutationFn: ({ id, ...body }: { id: string; severity: string; description: string; management: string | null; occurred_on: string }) => send(`/preventive/applications/${id}/reactions`, body),
      onSuccess,
    }),
    confirm: useMutation({ mutationFn: (input: { id: string; due_on: string; reason: string | null }) => send(`/preventive/schedules/${input.id}/confirm`, { due_on: input.due_on, reason: input.reason }), onSuccess }),
    cancel: useMutation({ mutationFn: (input: { id: string; reason: string }) => send(`/preventive/schedules/${input.id}/cancel`, { reason: input.reason }), onSuccess }),
    saveProduct: useMutation({
      mutationFn: ({ id, ...body }: { id?: string; name: string; kind: string; species: string[]; route: string | null; is_active: boolean }) =>
        id ? send(`/preventive/products/${id}`, body, 'PATCH') : send('/preventive/products', body),
      onSuccess,
    }),
    saveProtocol: useMutation({
      mutationFn: ({ id, product_id, ...body }: Omit<Protocol, 'id' | 'condition_note' | 'min_age_weeks'> & { id?: string; min_age_weeks: number | null; condition_note: string | null }) =>
        id ? send(`/preventive/protocols/${id}`, body, 'PATCH') : send('/preventive/protocols', { product_id, ...body }),
      onSuccess,
    }),
  }
}
