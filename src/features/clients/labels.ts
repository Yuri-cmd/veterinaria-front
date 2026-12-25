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
