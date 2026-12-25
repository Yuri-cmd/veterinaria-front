import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { apiFetch } from '../api'

export interface ClientOption {
  id: string
  full_name: string
  document_type: string
  document_number: string
  primary_phone: string | null
}

/** Búsqueda de clientes activos para elegirlos desde otras pantallas (p. ej. el titular de un paciente). Con menos de 2 letras no consulta. */
export function useClientLookup(text: string) {
  const term = text.trim()
  return useQuery({
    queryKey: ['client-lookup', term],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: ClientOption[] }>(`/clients?status=active&per_page=8&q=${encodeURIComponent(term)}`, { signal })).data,
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
  })
}
