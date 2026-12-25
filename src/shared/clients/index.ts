import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../api'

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

export interface NewClientInput {
  /** Persona (DNI, C.E. o pasaporte) o empresa (RUC). */
  kind: 'person' | 'company'
  full_name: string
  document_type: string
  document_number: string
  phone: string
}

export interface ClientCandidate {
  id: string
  full_name: string
  document_type: string
  document_number: string
}

/**
 * Alta rápida de un cliente (persona o empresa) desde otra pantalla (p. ej. al registrar un paciente cuyo titular aún
 * no existe): solo nombre, documento y teléfono. Si se parece a alguien ya registrado el servidor responde 409 `possible_duplicates`.
 */
export function useQuickClient() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ input, acknowledgeDuplicates }: { input: NewClientInput; acknowledgeDuplicates: boolean }) =>
      (
        await apiFetch<{ data: { id: string; full_name: string } }>('/clients', {
          method: 'POST',
          body: {
            kind: input.kind,
            full_name: input.full_name,
            document_type: input.document_type,
            document_number: input.document_number,
            contacts: input.phone.trim() === '' ? [] : [{ type: 'phone', value: input.phone.trim(), is_primary: true }],
            ...(acknowledgeDuplicates ? { acknowledge_duplicates: true } : {}),
          },
        })
      ).data,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['clients'] }),
  })
}

/** Clientes parecidos que el servidor devuelve al rechazar un alta (409 `possible_duplicates`). */
export function candidatesOf(error: unknown): ClientCandidate[] {
  if (!(error instanceof ApiError) || error.code !== 'possible_duplicates') return []
  return (error.extensions.candidates as ClientCandidate[] | undefined) ?? []
}
