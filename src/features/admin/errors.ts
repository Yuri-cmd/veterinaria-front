import { ApiError } from '../../shared/api'

/** Errores de validación (422) por campo; vacío para cualquier otro error. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.status !== 422) return {}
  return Object.fromEntries(Object.entries(error.errors).map(([field, messages]) => [field, messages[0] ?? '']))
}

/** Mensaje general para mostrar sobre el formulario. */
export function formMessage(error: unknown): string | null {
  if (!(error instanceof ApiError)) return error ? 'No se pudo guardar. Inténtalo de nuevo.' : null
  if (error.status === 409) return 'Otra persona cambió este registro. Se actualizó la lista; revisa y vuelve a intentarlo.'
  if (error.status === 422) return null
  return error.message
}
