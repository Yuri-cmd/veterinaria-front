import type { BadgeTone } from '../../shared/ui'
import type { IdentityCheck, PrivacyChannel, PrivacyRequest, PrivacyStatus } from './api'

export const CHANNEL_LABEL: Record<PrivacyChannel, string> = { in_person: 'En persona', email: 'Por correo', letter: 'Por carta', web: 'Por la web', other: 'Otro medio' }

export const IDENTITY_CHECK_LABEL: Record<IdentityCheck, string> = {
  document_seen: 'Se vio su documento de identidad',
  callback: 'Se le devolvió la llamada al número registrado',
  other: 'Otra forma',
}

export const STATUS_TONE: Record<PrivacyStatus, BadgeTone> = { received: 'warning', in_review: 'warning', fulfilled: 'success', rejected: 'danger', withdrawn: 'neutral' }

const plural = (n: number) => `${n} ${n === 1 ? 'día hábil' : 'días hábiles'}`

/** Cuánto falta (o cuánto se pasó) del plazo, en palabras y con su tono; nada si la solicitud ya se cerró. */
export function deadline(request: Pick<PrivacyRequest, 'days_left'>): { text: string; tone: BadgeTone } | null {
  const left = request.days_left
  if (left === null) return null
  if (left < 0) return { text: `Vencida hace ${plural(-left)}`, tone: 'danger' }
  if (left === 0) return { text: 'Vence hoy', tone: 'danger' }
  return { text: `Quedan ${plural(left)}`, tone: left <= 3 ? 'warning' : 'neutral' }
}
