import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api'

export interface Contraindication {
  id: string
  active_ingredient: string
  condition: string
  aliases: string[]
  note: string | null
}

export type ContraindicationInput = Omit<Contraindication, 'id'>

const KEY = ['pharmacy', 'contraindications']

export function useContraindications() {
  return useQuery({
    queryKey: KEY,
    queryFn: async ({ signal }) => (await apiFetch<{ data: Contraindication[] }>('/pharmacy/contraindications', { signal })).data,
  })
}

export function useContraindicationMutations() {
  const client = useQueryClient()
  const onSuccess = () => client.invalidateQueries({ queryKey: ['pharmacy'] })

  return {
    create: useMutation({ mutationFn: (input: ContraindicationInput) => apiFetch('/pharmacy/contraindications', { method: 'POST', body: input }), onSuccess }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: ContraindicationInput }) => apiFetch(`/pharmacy/contraindications/${id}`, { method: 'PATCH', body: input }),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: string) => apiFetch(`/pharmacy/contraindications/${id}`, { method: 'DELETE' }), onSuccess }),
  }
}
