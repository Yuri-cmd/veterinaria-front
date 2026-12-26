import type { BadgeTone } from '../../shared/ui'
import type { AdmissionPriority } from './api'

export const PRIORITY_TONE: Record<AdmissionPriority, BadgeTone> = {
  critical: 'danger',
  emergency: 'danger',
  urgent: 'warning',
  priority: 'warning',
  scheduled: 'neutral',
}

/** Franja de color a la izquierda de cada tarjeta: se ve de lejos qué es urgente. */
export const PRIORITY_BAR: Record<AdmissionPriority, string> = {
  critical: 'border-l-error',
  emergency: 'border-l-error',
  urgent: 'border-l-tertiary',
  priority: 'border-l-tertiary',
  scheduled: 'border-l-outline-variant',
}

export const SCALE_LABEL: Record<string, string> = {
  consciousness: 'Estado de conciencia',
  hydration: 'Hidratación',
  mucous: 'Mucosas',
  capillary_refill: 'Llenado capilar',
  mobility: 'Movilidad',
  breathing: 'Respiración',
}

/** Texto de cuánto lleva esperando. */
export function waitText(minutes: number): string {
  if (minutes < 1) return 'Recién llegó'
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}
