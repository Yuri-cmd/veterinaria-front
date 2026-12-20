import { apiFetch } from '../../shared/api'

export type Severity = 'info' | 'warning' | 'critical'
export type Values = Record<string, unknown> | null

export interface AuditLogEntry {
  id: string
  seq: number
  user_id: string | null
  user_name: string | null
  action: string
  auditable_type: string | null
  auditable_id: string | null
  old_values: Values
  new_values: Values
  reason: string | null
  ip: string | null
  occurred_at: string
}

export interface SecurityEventEntry {
  id: string
  user_id: string | null
  user_name: string | null
  type: string
  severity: Severity
  ip: string | null
  metadata: Values
  occurred_at: string
}

export interface CursorPage<T> {
  data: T[]
  meta: { per_page: number; has_more: boolean; next_cursor: string | null }
}

export interface AuditActor {
  id: string
  name: string
}

export interface AuditFilters {
  from: string
  to: string
  /** Id del usuario que hizo el cambio ('' = todos). */
  userId: string
  /** Acción (bitácora) o tipo de evento (seguridad). */
  kind: string
  severity: string
}

export const EMPTY_FILTERS: AuditFilters = { from: '', to: '', userId: '', kind: '', severity: '' }

/** Convierte un día (AAAA-MM-DD) del selector a un instante ISO; el fin de rango incluye todo el día. */
function toInstant(day: string, endOfDay: boolean): string {
  return new Date(`${day}T${endOfDay ? '23:59:59' : '00:00:00'}`).toISOString()
}

function query(filters: AuditFilters, kindParam: 'action' | 'type', cursor: string | null): string {
  const params = new URLSearchParams({ per_page: '25' })
  if (filters.userId) params.set('user_id', filters.userId)
  if (filters.kind) params.set(kindParam, filters.kind)
  if (filters.from) params.set('from', toInstant(filters.from, false))
  if (filters.to) params.set('to', toInstant(filters.to, true))
  if (kindParam === 'type' && filters.severity) params.set('severity', filters.severity)
  if (cursor) params.set('cursor', cursor)

  return params.toString()
}

export function fetchAuditLogs(filters: AuditFilters, cursor: string | null, signal?: AbortSignal) {
  return apiFetch<CursorPage<AuditLogEntry>>(`/audit/logs?${query(filters, 'action', cursor)}`, { signal })
}

export function fetchSecurityEvents(filters: AuditFilters, cursor: string | null, signal?: AbortSignal) {
  return apiFetch<CursorPage<SecurityEventEntry>>(`/audit/security-events?${query(filters, 'type', cursor)}`, { signal })
}

export function fetchAuditActors(signal?: AbortSignal) {
  return apiFetch<{ data: AuditActor[] }>('/audit/actors', { signal })
}
