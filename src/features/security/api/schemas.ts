import { z } from 'zod'
import { ApiError } from '../../../shared/api'

export const passwordSchema = z.object({ password: z.string().min(1, 'Ingresa tu contraseña.') })
export type PasswordValues = z.infer<typeof passwordSchema>

export const codeSchema = z.object({ code: z.string().trim().min(1, 'Ingresa el código.').max(32, 'El código es demasiado largo.') })
export type CodeValues = z.infer<typeof codeSchema>

export const passwordAndCodeSchema = passwordSchema.merge(codeSchema)
export type PasswordAndCodeValues = z.infer<typeof passwordAndCodeSchema>

/** Mensaje de validación del servidor para un campo, o de espera si hubo demasiados intentos. */
export function serverMessage(error: unknown, field: string): string | undefined {
  if (!(error instanceof ApiError)) {
    return 'No pudimos completar la operación. Revisa tu conexión e inténtalo de nuevo.'
  }
  if (error.status === 429) {
    const minutes = Math.max(1, Math.ceil((error.retryAfter ?? 60) / 60))
    return `Demasiados intentos. Inténtalo de nuevo en ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`
  }

  return error.errors[field]?.[0]
}
