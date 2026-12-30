import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api'

export interface FieldDefinition {
  key?: string
  label: string
  type: 'text' | 'number' | 'choice' | 'yesno'
  unit: string | null
  options: string[]
  required: boolean
}

export interface ClinicalForm {
  id: string
  name: string
  species: string[]
  kinds: string[]
  specialty_code: string | null
  fields: FieldDefinition[]
  is_active: boolean
}

export type ClinicalFormInput = Omit<ClinicalForm, 'id' | 'is_active'> & { is_active?: boolean }

const KEY = ['clinical', 'forms']

export function useClinicalForms() {
  return useQuery({ queryKey: KEY, queryFn: async ({ signal }) => (await apiFetch<{ data: ClinicalForm[] }>('/clinical/forms', { signal })).data })
}

export function useEncounterKinds() {
  return useQuery({
    queryKey: ['clinical', 'encounter-kinds'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: { kinds: Record<string, string> } }>('/clinical/encounter-form', { signal })).data.kinds,
  })
}

export function useClinicalFormMutations() {
  const client = useQueryClient()
  const onSuccess = () => client.invalidateQueries({ queryKey: ['clinical'] })

  return {
    create: useMutation({ mutationFn: (input: ClinicalFormInput) => apiFetch('/clinical/forms', { method: 'POST', body: input }), onSuccess }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: ClinicalFormInput }) => apiFetch(`/clinical/forms/${id}`, { method: 'PATCH', body: input }),
      onSuccess,
    }),
  }
}
