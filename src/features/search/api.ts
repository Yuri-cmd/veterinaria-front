import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api'

export interface ClientHit {
  id: string
  full_name: string
  document_type: string
  document_number: string
  primary_phone: string | null
}

export interface PatientHit {
  id: string
  code: string
  name: string
  primary_owner: { id: string; full_name: string } | null
}

const LIMIT = 5

/**
 * Búsqueda global: reutiliza los listados de cada módulo (clientes y pacientes activos) con pocos resultados.
 * Solo consulta lo que la persona puede ver, y no consulta con menos de 2 letras.
 */
export function useGlobalSearch(text: string, options: { clients: boolean; patients: boolean }) {
  const term = text.trim()
  const enabled = term.length >= 2
  const q = encodeURIComponent(term)

  const clients = useQuery({
    queryKey: ['global-search', 'clients', term],
    queryFn: async ({ signal }) => (await apiFetch<{ data: ClientHit[] }>(`/clients?status=active&per_page=${LIMIT}&q=${q}`, { signal })).data,
    enabled: enabled && options.clients,
    placeholderData: keepPreviousData,
  })
  const patients = useQuery({
    queryKey: ['global-search', 'patients', term],
    queryFn: async ({ signal }) => (await apiFetch<{ data: PatientHit[] }>(`/patients?status=active&per_page=${LIMIT}&q=${q}`, { signal })).data,
    enabled: enabled && options.patients,
    placeholderData: keepPreviousData,
  })

  return { clients, patients, enabled }
}
