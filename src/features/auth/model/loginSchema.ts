import { z } from 'zod'

/** Forma de los datos del login. El servidor es quien decide si las credenciales son válidas. */
export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Ingresa tu correo.').email('Ingresa un correo válido.'),
  password: z.string().min(1, 'Ingresa tu contraseña.'),
  remember: z.boolean(),
})

export type LoginValues = z.infer<typeof loginSchema>
