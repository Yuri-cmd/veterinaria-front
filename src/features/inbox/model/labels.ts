import type { BadgeTone } from '../../../shared/ui'
import type { AlertSeverity, TaskPriority, TaskStatus } from '../api'

export const PRIORITY: Record<TaskPriority, { label: string; tone: BadgeTone }> = {
  urgent: { label: 'Urgente', tone: 'danger' },
  high: { label: 'Alta', tone: 'warning' },
  normal: { label: 'Normal', tone: 'neutral' },
  low: { label: 'Baja', tone: 'neutral' },
}

export const STATUS: Record<TaskStatus, string> = {
  open: 'Pendiente',
  in_progress: 'En curso',
  done: 'Hecha',
  cancelled: 'Cancelada',
}

export const SEVERITY: Record<AlertSeverity, { label: string; tone: BadgeTone }> = {
  critical: { label: 'Crítica', tone: 'danger' },
  warning: { label: 'Advertencia', tone: 'warning' },
  info: { label: 'Informativa', tone: 'neutral' },
}

/** "Vence el 21 dic, 14:30" o "Venció el …", en la zona horaria de la organización. */
export function dueLabel(iso: string, overdue: boolean, timeZone: string): string {
  const when = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone }).format(new Date(iso))

  return `${overdue ? 'Venció el' : 'Vence el'} ${when}`
}

export function momentLabel(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(iso))
}
