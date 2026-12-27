import type { BadgeTone } from '../../shared/ui'
import type { AppointmentStatus, Channel } from './api'
import type { Frequency } from './dates'

export const STATUS_TONE: Record<AppointmentStatus, BadgeTone> = {
  requested: 'neutral',
  pending: 'warning',
  confirmed: 'success',
  waiting: 'warning',
  in_service: 'success',
  done: 'neutral',
  cancelled: 'danger',
  rescheduled: 'neutral',
  no_show: 'danger',
}

export const CHANNEL_LABEL: Record<Channel, string> = {
  phone: 'Teléfono',
  walk_in: 'En persona',
  whatsapp: 'WhatsApp',
  web: 'Web',
  other: 'Otro',
}

/** Acción que se muestra en el botón para pasar a cada estado (lo que hace, no cómo queda). */
export const ACTION_LABEL: Partial<Record<AppointmentStatus, string>> = {
  confirmed: 'Confirmar cita',
  waiting: 'El paciente llegó',
  in_service: 'Iniciar atención',
  done: 'Marcar como atendida',
}

/** Estados que tienen su propio paso (con motivo): no se ofrecen como botón directo. */
export const REASON_STATES: readonly AppointmentStatus[] = ['cancelled', 'no_show', 'rescheduled']

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  weekly: 'Cada semana',
  biweekly: 'Cada 2 semanas',
  monthly: 'Cada mes',
}

export type TimeOfDay = 'any' | 'morning' | 'afternoon'

export const TIME_OF_DAY_LABEL: Record<TimeOfDay, string> = {
  any: 'Cualquier hora',
  morning: 'Por la mañana',
  afternoon: 'Por la tarde',
}
