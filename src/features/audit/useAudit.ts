import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { fetchAuditActors, fetchAuditLogs, fetchSecurityEvents, type AuditFilters } from './api'

/** Bitácora de cambios con paginación por cursor ("Cargar más"). Solo consulta mientras su pestaña está activa. */
export function useAuditLogs(filters: AuditFilters, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['audit', 'logs', filters],
    queryFn: ({ pageParam, signal }) => fetchAuditLogs(filters, pageParam, signal),
    enabled,
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.meta.has_more ? last.meta.next_cursor : undefined),
  })
}

export function useSecurityEvents(filters: AuditFilters, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['audit', 'security', filters],
    queryFn: ({ pageParam, signal }) => fetchSecurityEvents(filters, pageParam, signal),
    enabled,
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.meta.has_more ? last.meta.next_cursor : undefined),
  })
}

/** Usuarios de la organización, para el filtro "Usuario". Cambian poco: se reutilizan 5 minutos. */
export function useAuditActors() {
  return useQuery({
    queryKey: ['audit', 'actors'],
    queryFn: ({ signal }) => fetchAuditActors(signal),
    staleTime: 5 * 60_000,
    select: (response) => response.data,
  })
}
