import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ApiError } from '../../../shared/api'
import { Alert, Button, FormField, IconInput } from '../../../shared/ui'
import { useForgotPassword } from '../api/usePasswordRecovery'
import { fieldError, waitMessage } from '../model/apiMessages'
import { forgotPasswordSchema, type ForgotPasswordValues } from '../model/recoverySchemas'

function messageFor(error: unknown): string {
  if (error instanceof ApiError && error.status === 429) {
    return waitMessage(error)
  }

  return fieldError(error, 'email') ?? 'No pudimos enviar la solicitud. Revisa tu conexión e inténtalo de nuevo.'
}

/** Pide el enlace de recuperación. El aviso de éxito es el mismo exista o no la cuenta. */
export function ForgotPasswordForm() {
  const forgot = useForgotPassword()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' } })

  if (forgot.isSuccess) {
    return <Alert tone="info">{forgot.data.message}</Alert>
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => forgot.mutate(values.email))}
      className="flex flex-col gap-gutter-md"
      aria-label="Recuperar contraseña"
    >
      {forgot.isError ? <Alert tone="error">{messageFor(forgot.error)}</Alert> : null}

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

      <Button type="submit" disabled={forgot.isPending} className="w-full">
        {forgot.isPending ? 'Enviando…' : 'Enviar enlace'}
      </Button>
    </form>
  )
}
