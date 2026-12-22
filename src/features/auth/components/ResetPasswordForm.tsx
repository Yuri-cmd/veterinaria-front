import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { ApiError } from '../../../shared/api'
import { Alert, Button, FormField, PasswordInput } from '../../../shared/ui'
import { useResetPassword } from '../api/usePasswordRecovery'
import { fieldError, waitMessage } from '../model/apiMessages'
import { newPasswordSchema, type NewPasswordValues } from '../model/recoverySchemas'

export interface ResetPasswordFormProps {
  token: string
  email: string
}

function generalMessage(error: unknown): string | null {
  if (error instanceof ApiError && error.status === 429) {
    return waitMessage(error)
  }
  if (error instanceof ApiError && error.status === 422) {
    return error.errors.token?.[0] ?? error.errors.email?.[0] ?? null
  }

  return error instanceof ApiError ? null : 'No pudimos cambiar la contraseña. Revisa tu conexión e inténtalo de nuevo.'
}

/** Define la contraseña nueva con el enlace recibido por correo. */
export function ResetPasswordForm({ token, email }: ResetPasswordFormProps) {
  const reset = useResetPassword()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NewPasswordValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '', password_confirmation: '' },
  })

  if (reset.isSuccess) {
    return (
      <div className="flex flex-col gap-gutter-md">
        <Alert tone="info">{reset.data.message}</Alert>
        <Link
          to="/login"
          className="inline-flex min-h-[44px] items-center justify-center rounded-base bg-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-on-primary hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Ir a iniciar sesión
        </Link>
      </div>
    )
  }

  const general = reset.isError ? generalMessage(reset.error) : null
  const serverPasswordError = reset.isError ? fieldError(reset.error, 'password') : undefined

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => reset.mutate({ token, email, ...values }))}
      className="flex flex-col gap-gutter-md"
      aria-label="Restablecer contraseña"
    >
      {general ? <Alert tone="error">{general}</Alert> : null}

      <FormField
        label="Contraseña nueva"
        error={errors.password?.message ?? serverPasswordError}
        hint="Mínimo 10 caracteres, con letras y números."
      >
        {(control) => <PasswordInput {...control} autoComplete="new-password" {...register('password')} />}
      </FormField>

      <FormField label="Repite la contraseña" error={errors.password_confirmation?.message}>
        {(control) => <PasswordInput {...control} autoComplete="new-password" {...register('password_confirmation')} />}
      </FormField>

      <Button type="submit" disabled={reset.isPending} className="w-full">
        {reset.isPending ? 'Guardando…' : 'Cambiar contraseña'}
      </Button>
    </form>
  )
}
