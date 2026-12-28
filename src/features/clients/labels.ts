import type { Channel, ClientKind, ContactType, DuplicateCandidate } from './api'

export const KIND_LABEL: Record<ClientKind, string> = { person: 'Persona', company: 'Empresa' }

export const DOCUMENT_LABEL: Record<string, string> = { dni: 'DNI', ce: 'C.E.', ruc: 'RUC', passport: 'Pasaporte', other: 'Otro' }

export const CONTACT_LABEL: Record<ContactType, string> = { phone: 'Teléfono', whatsapp: 'WhatsApp', email: 'Correo' }

export const CHANNEL_LABEL: Record<Channel, string> = { phone: 'Llamada', whatsapp: 'WhatsApp', email: 'Correo', sms: 'SMS' }

export const REASON_LABEL: Record<DuplicateCandidate['reasons'][number], string> = {
  document: 'mismo documento',
  contact: 'mismo teléfono o correo',
  name: 'mismo nombre',
}

export function documentText(type: string, number: string): string {
  return `${DOCUMENT_LABEL[type] ?? type} ${number}`
}

export const MESSAGE_TEMPLATE_LABEL: Record<string, string> = { appointment_reminder: 'Recordatorio de cita' }

export const MESSAGE_CHANNEL_LABEL: Record<string, string> = { email: 'Correo', whatsapp: 'WhatsApp', sms: 'SMS' }

export const PET_RELATIONSHIP_LABEL: Record<string, string> = { owner: 'Titular', family: 'Familiar', caretaker: 'Cuidador', breeder: 'Criador', other: 'Otro' }

export const LINK_STATUS_LABEL: Record<'active' | 'scheduled' | 'ended', string> = { active: 'Vigente', scheduled: 'Programada', ended: 'Terminada' }

/** Valor de un consentimiento o preferencia, en palabras. */
export function consentValue(value: boolean | string | null): string {
  if (value === null) return 'sin definir'
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  return CHANNEL_LABEL[value as Channel] ?? value
}
