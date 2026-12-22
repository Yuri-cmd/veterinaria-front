import { z } from 'zod'

export const forgotPasswordSchema = z.object({
  email: z.string().trim().min(1, 'Ingresa tu correo.').email('Ingresa un correo válido.'),
})
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

/** Misma regla que el servidor (10+ caracteres, con letras y números); el servidor sigue siendo quien decide. */
export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(10, 'Usa al menos 10 caracteres.')
      .max(128, 'Usa como máximo 128 caracteres.')
      .regex(/\p{L}/u, 'Incluye al menos una letra.')
      .regex(/\d/, 'Incluye al menos un número.'),
    password_confirmation: z.string().min(1, 'Repite la contraseña.'),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'Las contraseñas no coinciden.',
  })
export type NewPasswordValues = z.infer<typeof newPasswordSchema>

export const mfaCodeSchema = z.object({
  code: z.string().trim().min(1, 'Ingresa el código.').max(32, 'El código es demasiado largo.'),
})
export type MfaCodeValues = z.infer<typeof mfaCodeSchema>
