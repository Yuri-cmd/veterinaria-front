import type { AlertKind, AllergyCategory, AllergySeverity, BackgroundSource, HistoryKind, DeathType, PatientStatus, Relationship } from './api'

export const STATUS_LABEL: Record<PatientStatus, string> = { active: 'Activo', inactive: 'Inactivo', deceased: 'Fallecido', merged: 'Fusionado' }

export const DEATH_LABEL: Record<DeathType, string> = { natural: 'Natural', euthanasia: 'Eutanasia', accident: 'Accidente', unknown: 'No se sabe' }

export const RELATIONSHIP_LABEL: Record<Relationship, string> = { owner: 'Titular', family: 'Familiar', caretaker: 'Cuidador', breeder: 'Criador', other: 'Otro' }

/** Nombre de un elemento de catálogo a partir de su código; si no está, el código tal cual. */
export function nameOf(items: { code: string; name: string }[], code: string | null): string {
  if (code === null) return '—'
  return items.find((item) => item.code === code)?.name ?? code
}

export const HISTORY_KIND_LABEL: Record<HistoryKind, string> = {
  medical: 'Enfermedad o problema',
  surgical: 'Cirugía',
  chronic: 'Condición crónica',
  behavior: 'Comportamiento',
  nutrition: 'Alimentación',
  other: 'Otro',
}

export const ALLERGY_CATEGORY_LABEL: Record<AllergyCategory, string> = {
  drug: 'Medicamento',
  food: 'Alimento',
  environmental: 'Ambiental',
  other: 'Otra',
}

export const SEVERITY_LABEL: Record<AllergySeverity, string> = { mild: 'Leve', moderate: 'Moderada', severe: 'Grave', life_threatening: 'Riesgo de vida' }

export const SOURCE_LABEL: Record<BackgroundSource, string> = {
  owner: 'Lo contó el titular',
  previous_vet: 'Otra veterinaria',
  document: 'Documento o carné',
  own_clinic: 'Esta clínica',
}

export const ALERT_KIND_LABEL: Record<AlertKind, string> = { handling_risk: 'Riesgo de manejo', restriction: 'Restricción' }
