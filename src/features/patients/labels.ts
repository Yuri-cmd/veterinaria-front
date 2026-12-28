import type { VerificationChannel, VerificationMethod, VerificationScope, AlertKind, AllergyCategory, AllergySeverity, BackgroundSource, HistoryKind, DeathType, PatientStatus, Relationship } from './api'

export const STATUS_LABEL: Record<PatientStatus, string> = { active: 'Activo', inactive: 'Inactivo', deceased: 'Fallecido', merged: 'Fusionado' }

export const DEATH_LABEL: Record<DeathType, string> = { natural: 'Natural', euthanasia: 'Eutanasia', accident: 'Accidente', unknown: 'No se sabe' }

export const GUARDIAN_SCOPES = [
  { key: 'can_pick_up', label: 'Recoger al paciente' },
  { key: 'can_receive_info', label: 'Recibir información' },
  { key: 'can_receive_results', label: 'Recibir resultados' },
  { key: 'can_authorize_procedures', label: 'Autorizar procedimientos' },
] as const

export const VERIFICATION_SCOPE_LABEL: Record<VerificationScope, string> = {
  pick_up: 'Recoger al paciente',
  receive_info: 'Recibir información',
  receive_results: 'Recibir resultados',
  authorize_procedures: 'Autorizar procedimientos',
}

export const VERIFICATION_CHANNEL_LABEL: Record<VerificationChannel, string> = { phone: 'Llamada telefónica', whatsapp: 'WhatsApp', in_person: 'En persona', email: 'Correo' }

export const VERIFICATION_METHOD_LABEL: Record<VerificationMethod, string> = {
  document_and_pet: 'Documento y datos de la mascota',
  callback: 'Devolví la llamada al número registrado',
  in_person_id: 'Mostró su documento en persona',
  other: 'Otro',
}

export const GUARDIAN_STATUS_LABEL: Record<'active' | 'scheduled' | 'ended', string> = { active: 'Vigente', scheduled: 'Programada', ended: 'Terminada' }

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
