import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api'

export interface CatalogDiagnosis {
  id: string
  name: string
  synonyms: string[]
  classification: string
  classification_label: string
  species: string[]
  is_zoonotic: boolean
  risk: string
  risk_label: string
  is_active: boolean
  replaced_by: string | null
}

export interface DiagnosisInput {
  name: string
  synonyms: string[]
  classification: string
  risk: string
  species: string[]
  is_zoonotic: boolean
  is_active?: boolean
  replaced_by?: string | null
}

export interface DiagnosisOptions {
  classifications: { value: string; label: string }[]
  risks: { value: string; label: string }[]
}

const KEY = ['clinical', 'diagnoses']

export function useDiagnosisCatalog(search: string) {
  return useQuery({
    queryKey: [...KEY, 'catalog', search],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: CatalogDiagnosis[] }>(`/clinical/diagnoses?all=1${search ? `&search=${encodeURIComponent(search)}` : ''}`, { signal })).data,
  })
}

export function useDiagnosisOptions() {
  return useQuery({
    queryKey: [...KEY, 'options'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: DiagnosisOptions }>('/clinical/diagnosis-options', { signal })).data,
    staleTime: Infinity,
  })
}

export function useDiagnosisMutations() {
  const client = useQueryClient()
  const onSuccess = () => client.invalidateQueries({ queryKey: KEY })

  return {
    create: useMutation({ mutationFn: (input: DiagnosisInput) => apiFetch('/clinical/diagnoses', { method: 'POST', body: input }), onSuccess }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: DiagnosisInput }) => apiFetch(`/clinical/diagnoses/${id}`, { method: 'PATCH', body: input }),
      onSuccess,
    }),
  }
}
