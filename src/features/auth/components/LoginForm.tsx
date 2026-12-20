import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ApiError } from '../../../shared/api'
import { Button, FormField, Input } from '../../../shared/ui'
import { useLogin } from '../api/useLogin'
import { loginSchema, type LoginValues } from '../model/loginSchema'

function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      const minutes = Math.max(1, Math.ceil((error.retryAfter ?? 60) / 60))
      return `Demasiados intentos. Inténtalo de nuevo en ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`
    }
    if (error.status === 422) {
      return error.errors.email?.[0] ?? 'Las credenciales no son correctas.'
    }
  }
  return 'No pudimos iniciar sesión. Revisa tu conexión e inténtalo de nuevo.'
}

/** Formulario de acceso. Al tener éxito deja la sesión en caché; la página decide a dónde ir. */
export function LoginForm() {
  const login = useLogin()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) })

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => login.mutate(values))}
      className="flex flex-col gap-4"
      aria-label="Iniciar sesión"
    >
      <FormField label="Correo" error={errors.email?.message}>
        {(control) => <Input {...control} type="email" autoComplete="username" {...register('email')} />}
      </FormField>

      <FormField label="Contraseña" error={errors.password?.message}>
        {(control) => <Input {...control} type="password" autoComplete="current-password" {...register('password')} />}
      </FormField>

      {login.isError ? (
        <p role="alert" className="rounded-md bg-error-container px-3 py-2 text-sm text-on-error-container">
          {messageFor(login.error)}
        </p>
      ) : null}

      <Button type="submit" disabled={login.isPending}>
        {login.isPending ? 'Ingresando…' : 'Ingresar'}
      </Button>
    </form>
  )
}
