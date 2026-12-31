import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'

export interface FollowUpEvent {
  id: string
  kind: 'contact' | 'message' | 'assessment' | 'note' | 'rescheduled' | 'closed'
  channel: string | null
  reached: boolean | null
  note: string | null
  author: string | null
  created_at: string
  delivery?: string | null
}

export interface FollowUp {
  id: string
  patient: { id: string; name: string | null; code: string | null }
  type: string
  type_label: string
  reason: string
  priority: 'normal' | 'high' | 'urgent'
  due_on: string
  overdue: boolean
  status: 'pending' | 'done' | 'cancelled'
  result_label: string | null
  assignee: string | null
  assignee_role: string | null
  events?: FollowUpEvent[]
  recipient?: { name: string | null; email: string | null; blocked: string | null } | null
}

export interface NewFollowUp {
  patient_id: string
  type: string
  reason: string
  priority: string
  due_on: string
  assignee: string
  source_type: string | null
  source_id: string | null
}

const key = ['follow-ups'] as const

export function followUpMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudo completar la operación. Inténtalo de nuevo.'
}

export function useFollowUps(status: 'pending' | 'closed', patientId: string | null) {
  return useQuery({
    queryKey: [...key, 'list', status, patientId],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: FollowUp[] }>(`/follow-ups?status=${status}${patientId ? `&patient_id=${encodeURIComponent(patientId)}` : ''}`, { signal })).data,
  })
}

export function useFollowUp(id: string) {
  return useQuery({
    queryKey: [...key, 'detail', id],
    queryFn: async ({ signal }) => (await apiFetch<{ data: FollowUp }>(`/follow-ups/${id}`, { signal })).data,
  })
}

export function useFollowUpMutations() {
  const queryClient = useQueryClient()
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: key })
  const send = async (path: string, body: unknown) => {
    await apiFetch(path, { method: 'POST', body })
  }

  return {
    create: useMutation({ mutationFn: (input: NewFollowUp) => send('/follow-ups', input), onSuccess }),
    record: useMutation({
      mutationFn: ({ id, ...body }: { id: string; kind: string; channel: string | null; reached: boolean | null; note: string | null }) => send(`/follow-ups/${id}/events`, body),
      onSuccess,
    }),
    message: useMutation({ mutationFn: ({ id, message }: { id: string; message: string }) => send(`/follow-ups/${id}/message`, { message }), onSuccess }),
    reschedule: useMutation({ mutationFn: ({ id, ...body }: { id: string; due_on: string; reason: string }) => send(`/follow-ups/${id}/reschedule`, body), onSuccess }),
    close: useMutation({ mutationFn: ({ id, ...body }: { id: string; result: string; note: string }) => send(`/follow-ups/${id}/close`, body), onSuccess }),
  }
}
