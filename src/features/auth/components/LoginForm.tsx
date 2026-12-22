import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { ApiError } from '../../../shared/api'
import { Alert, Button, CheckboxField, FormField, IconInput, PasswordInput } from '../../../shared/ui'
import { useLogin } from '../api/useLogin'
import { waitMessage } from '../model/apiMessages'
import { loginSchema, type LoginValues } from '../model/loginSchema'

function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return waitMessage(error)
    }
    if (error.status === 422) {
      return error.errors.email?.[0] ?? 'Las credenciales no son correctas.'
    }
  }
  return 'No pudimos iniciar sesión. Revisa tu conexión e inténtalo de nuevo.'
}

export interface LoginFormProps {
  /** La contraseña fue correcta pero la cuenta exige el código de verificación en dos pasos. */
  onMfaRequired?: () => void
}

/** Formulario de acceso. Al tener éxito deja la sesión en caché; la página decide a dónde ir. */
export function LoginForm({ onMfaRequired }: LoginFormProps) {
  const login = useLogin()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { remember: false } })

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) =>
        login.mutate(values, {
          onSuccess: (result) => {
            if (result.status === 'mfa_required') {
              onMfaRequired?.()
            }
          },
        }),
      )}
      className="flex flex-col gap-gutter-md"
      aria-label="Iniciar sesión"
    >
      {login.isError ? <Alert tone="error">{messageFor(login.error)}</Alert> : null}

      <FormField label="Correo" error={errors.email?.message}>
        {(control) => (
          <IconInput
            {...control}
            icon="mail"
            type="email"
            autoComplete="username"
            placeholder="doctora.martinez@clinica.com"
            {...register('email')}
          />
        )}
      </FormField>

      <FormField
        label="Contraseña"
        error={errors.password?.message}
        labelAdornment={
          <Link
            to="/olvide-contrasena"
            className="rounded-sm font-label text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        }
      >
        {(control) => (
          <PasswordInput
            {...control}
            autoComplete="current-password"
            placeholder="Ingresa tu contraseña"
            {...register('password')}
          />
        )}
      </FormField>

      <div className="pt-gutter-xs">
        <CheckboxField label="Mantener sesión iniciada" {...register('remember')} />
      </div>

      <Button type="submit" disabled={login.isPending} className="mt-gutter-xs w-full">
        {login.isPending ? 'Ingresando…' : 'Ingresar'}
      </Button>
    </form>
  )
}
