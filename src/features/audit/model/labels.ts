import { roleName } from '../../../shared/auth'
import type { AuditLogEntry, SecurityEventEntry, Severity, Values } from '../api'

const DEFAULT_TIME_ZONE = 'America/Lima'

export const ACTION_LABELS: Record<string, string> = {
  created: 'Creó',
  updated: 'Modificó',
  deleted: 'Eliminó',
  'role.attached': 'Asignó rol',
  'role.detached': 'Quitó rol',
  'permission.attached': 'Otorgó permiso',
  'permission.detached': 'Quitó permiso',
}

export const EVENT_LABELS: Record<string, string> = {
  login_succeeded: 'Inicio de sesión',
  login_failed: 'Intento fallido de inicio de sesión',
  login_locked: 'Cuenta bloqueada por intentos fallidos',
  logout: 'Cierre de sesión',
  role_changed: 'Cambio de rol',
  permissions_changed: 'Cambio de permisos',
}

export const SEVERITY_LABELS: Record<Severity, string> = { info: 'Informativo', warning: 'Advertencia', critical: 'Crítico' }

const ENTITY_LABELS: Record<string, string> = {
  User: 'Usuario',
  Organization: 'Organización',
  Branch: 'Sede',
  Role: 'Rol',
  Permission: 'Permiso',
}

export function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action
}

export function eventLabel(type: string): string {
  return EVENT_LABELS[type] ?? type
}

/** "App\Models\User" → "Usuario". Un tipo desconocido se muestra tal cual, sin su espacio de nombres. */
export function entityLabel(type: string | null): string {
  if (!type) return '—'
  const short = type.split(/[\\:]/).filter(Boolean).pop() ?? type

  return ENTITY_LABELS[short] ?? short
}

export function severityTone(severity: Severity): 'neutral' | 'warning' | 'danger' {
  return severity === 'critical' ? 'danger' : severity === 'warning' ? 'warning' : 'neutral'
}

/** Fecha y hora en la zona de la organización (nunca la del navegador), p. ej. "20/12/2026 09:30:15". */
export function formatWhen(iso: string, timeZone: string = DEFAULT_TIME_ZONE): string {
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone,
  }).format(new Date(iso))
}

const STATUS_LABELS: Record<string, string> = { active: 'Activo', inactive: 'Inactivo', suspended: 'Suspendido' }

export function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'string') return value
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (Array.isArray(value) && value.every((item) => typeof item === 'string')) return value.join(', ')

  return JSON.stringify(value)
}

/** Campos técnicos que no aportan a quien audita (identificadores internos y marcas de tiempo del registro). */
const HIDDEN_FIELDS = new Set(['id', 'organization_id', 'created_at', 'updated_at'])

const FIELD_LABELS: Record<string, string> = {
  name: 'Nombre',
  email: 'Correo',
  status: 'Estado',
  legal_name: 'Razón social',
  trade_name: 'Nombre comercial',
  ruc: 'RUC',
  code: 'Código',
  timezone: 'Zona horaria',
  roles: 'Roles',
  role: 'Rol',
  permissions: 'Permisos',
}

export function fieldLabel(field: string): string {
  return FIELD_LABELS[field] ?? field
}

/** Valor de un campo listo para mostrar: los roles y el estado se traducen; el resto se muestra tal cual. */
export function formatField(field: string, value: unknown): string {
  if ((field === 'roles' || field === 'role') && typeof value === 'string') return roleName(value)
  if ((field === 'roles' || field === 'role') && Array.isArray(value)) return value.map((item) => (typeof item === 'string' ? roleName(item) : String(item))).join(', ')
  if (field === 'status' && typeof value === 'string') return STATUS_LABELS[value] ?? value

  return formatValue(value)
}

export interface Change {
  field: string
  before: string | null
  after: string
}

/** Campos que cambiaron. En una modificación se compara antes/después; en alta o asignación solo hay "después". */
export function changesOf(entry: Pick<AuditLogEntry, 'old_values' | 'new_values'>): Change[] {
  const after: NonNullable<Values> = entry.new_values ?? {}
  const before: NonNullable<Values> = entry.old_values ?? {}

  return Object.keys(after)
    .filter((field) => !HIDDEN_FIELDS.has(field))
    .map((field) => ({
    field,
    before: field in before ? formatField(field, before[field]) : null,
    after: formatField(field, after[field]),
  }))
}

/** Detalle legible de un evento de seguridad (sin datos personales: el backend solo guarda huellas). */
export function eventDetail(event: Pick<SecurityEventEntry, 'type' | 'metadata'>): string {
  const meta = event.metadata ?? {}

  if (event.type === 'login_locked' && typeof meta.seconds_remaining === 'number') {
    return `Bloqueada durante ${Math.ceil(meta.seconds_remaining / 60)} min`
  }
  if (event.type === 'login_succeeded' && meta.remember === true) {
    return 'Con "Mantener sesión iniciada"'
  }
  if (event.type === 'role_changed' && Array.isArray(meta.roles)) {
    return `${meta.change === 'detached' ? 'Quitó' : 'Asignó'}: ${formatField('roles', meta.roles)}`
  }
  if (event.type === 'permissions_changed' && Array.isArray(meta.permissions)) {
    return `${meta.change === 'detached' ? 'Quitó' : 'Otorgó'}: ${meta.permissions.join(', ')}`
  }

  return ''
}
