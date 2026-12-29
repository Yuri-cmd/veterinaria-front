import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api'

export interface EncounterTemplate {
  id: string
  name: string
  fields: Record<string, string>
  can_remove: boolean
}

const key = ['clinical', 'templates'] as const

export function useEncounterTemplates(enabled: boolean) {
  return useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => (await apiFetch<{ data: EncounterTemplate[] }>('/clinical/templates', { signal })).data,
    enabled,
  })
}

export function useTemplateMutations() {
  const queryClient = useQueryClient()
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: key })

  return {
    save: useMutation({
      mutationFn: async (input: { name: string; fields: Record<string, string> }) => {
        await apiFetch('/clinical/templates', { method: 'POST', body: input })
      },
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: async (id: string) => {
        await apiFetch(`/clinical/templates/${id}`, { method: 'DELETE' })
      },
      onSuccess,
    }),
  }
}
