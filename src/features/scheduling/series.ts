import type { Appointment } from './api'

export type SeriesScopeValue = 'one' | 'following'

/** Cuántas citas vienen después de esta en su serie (0 si no es parte de una serie o es la última). */
export function followingCount(appointment: Appointment): number {
  return appointment.series ? Math.max(0, appointment.series.total - appointment.series.position) : 0
}
