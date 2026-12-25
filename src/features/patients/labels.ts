import type { DeathType, PatientStatus, Relationship } from './api'

export const STATUS_LABEL: Record<PatientStatus, string> = { active: 'Activo', inactive: 'Inactivo', deceased: 'Fallecido' }

export const DEATH_LABEL: Record<DeathType, string> = { natural: 'Natural', euthanasia: 'Eutanasia', accident: 'Accidente', unknown: 'No se sabe' }

export const RELATIONSHIP_LABEL: Record<Relationship, string> = { owner: 'Titular', family: 'Familiar', caretaker: 'Cuidador', breeder: 'Criador', other: 'Otro' }

/** Nombre de un elemento de catálogo a partir de su código; si no está, el código tal cual. */
export function nameOf(items: { code: string; name: string }[], code: string | null): string {
  if (code === null) return '—'
  return items.find((item) => item.code === code)?.name ?? code
}
