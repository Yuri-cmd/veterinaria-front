import type { ExtraField } from './api'

/** Cómo se lee una respuesta a un campo adicional: la usan la consulta cerrada y la historia impresa. */
export function answerText(field: ExtraField, value: string): string {
  if (field.type === 'yesno') return value === 'yes' ? 'Sí' : 'No'
  return field.unit ? `${value} ${field.unit}` : value
}
