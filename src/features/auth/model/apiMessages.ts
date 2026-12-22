import { ApiError } from '../../../shared/api'

/** Texto de espera ante un 429 (`Retry-After` en segundos). */
export function waitMessage(error: ApiError): string {
  const minutes = Math.max(1, Math.ceil((error.retryAfter ?? 60) / 60))

  return `Demasiados intentos. Inténtalo de nuevo en ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`
}

/** Primer mensaje de validación del servidor para un campo, si lo hay. */
export function fieldError(error: unknown, field: string): string | undefined {
  return error instanceof ApiError && error.status === 422 ? error.errors[field]?.[0] : undefined
}
