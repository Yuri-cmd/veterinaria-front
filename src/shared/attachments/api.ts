import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../api'

export interface Attachment {
  id: string
  encounter_id: string | null
  category: string
  category_label: string
  name: string
  mime: string
  size: number
  note: string | null
  scan_status: 'clean' | 'pending' | 'infected'
  scan_label: string
  voided_at: string | null
  void_reason: string | null
  created_at: string
}

const key = ['attachments'] as const

export const downloadUrl = (id: string) => `/api/v1/documents/attachments/${id}/download`

export function useAttachments(patientId: string | null, encounterId?: string, followUpId?: string) {
  return useQuery({
    queryKey: [...key, patientId, encounterId ?? null, followUpId ?? null],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ patient_id: patientId ?? '' })
      if (encounterId) params.set('encounter_id', encounterId)
      if (followUpId) params.set('follow_up_id', followUpId)
      return (await apiFetch<{ data: Attachment[] }>(`/documents/attachments?${params.toString()}`, { signal })).data
    },
    enabled: patientId !== null,
  })
}

export function useAttachmentMutations() {
  const queryClient = useQueryClient()
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: key })

  return {
    upload: useMutation({
      mutationFn: async (form: FormData) => {
        await apiFetch('/documents/attachments', { method: 'POST', body: form })
      },
      onSuccess,
    }),
    voidFile: useMutation({
      mutationFn: async (input: { id: string; reason: string }) => {
        await apiFetch(`/documents/attachments/${input.id}/void`, { method: 'POST', body: { reason: input.reason } })
      },
      onSuccess,
    }),
  }
}
