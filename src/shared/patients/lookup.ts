import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { apiFetch } from '../api'
import type { AlertSeverity } from './alerts'

export interface PatientOption {
  id: string
  code: string
  name: string
  species: string
  alert_level: AlertSeverity | null
  primary_owner: { id: string; full_name: string } | null
}

/** Búsqueda de pacientes activos para elegirlos desde otras pantallas (p. ej. la agenda). Con menos de 2 letras no consulta. */
export function usePatientLookup(text: string) {
  const term = text.trim()
  return useQuery({
    queryKey: ['patient-lookup', term],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: PatientOption[] }>(`/patients?status=active&per_page=8&q=${encodeURIComponent(term)}`, { signal })).data,
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
  })
}
