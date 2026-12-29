import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api'

export interface DoseLimit {
  species: string
  unit: string
  max_per_dose: number
  max_per_day: number | null
}

export interface CatalogMedication {
  id: string
  name: string
  active_ingredient: string
  form: string
  concentration: string | null
  presentation: string | null
  is_controlled: boolean
  is_active: boolean
  dose_limits: DoseLimit[]
}

export type MedicationInput = Pick<CatalogMedication, 'name' | 'active_ingredient' | 'form' | 'concentration' | 'presentation' | 'is_controlled'> & { is_active?: boolean }

const KEY = ['pharmacy', 'medications']

export function useMedicationCatalog(search: string) {
  return useQuery({
    queryKey: [...KEY, 'catalog', search],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: CatalogMedication[] }>(`/pharmacy/medications?all=1${search ? `&search=${encodeURIComponent(search)}` : ''}`, { signal })).data,
  })
}

export function useMedicationMutations() {
  const client = useQueryClient()
  const onSuccess = () => client.invalidateQueries({ queryKey: ['pharmacy'] })

  return {
    create: useMutation({ mutationFn: (input: MedicationInput) => apiFetch('/pharmacy/medications', { method: 'POST', body: input }), onSuccess }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: MedicationInput }) => apiFetch(`/pharmacy/medications/${id}`, { method: 'PATCH', body: input }),
      onSuccess,
    }),
    limits: useMutation({
      mutationFn: ({ id, limits }: { id: string; limits: DoseLimit[] }) => apiFetch(`/pharmacy/medications/${id}/dose-limits`, { method: 'PUT', body: { limits } }),
      onSuccess,
    }),
  }
}
