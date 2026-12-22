import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { ApiError } from '../../../shared/api'
import { Alert, Button, FormField, IconInput } from '../../../shared/ui'
import { useMfaChallenge } from '../api/useLogin'
import { fieldError, waitMessage } from '../model/apiMessages'
import { mfaCodeSchema, type MfaCodeValues } from '../model/recoverySchemas'

function messageFor(error: unknown): string {
  if (error instanceof ApiError && error.status === 429) {
    return waitMessage(error)
  }

  return fieldError(error, 'code') ?? 'No pudimos verificar el código. Revisa tu conexión e inténtalo de nuevo.'
}

export interface MfaChallengeFormProps {
  /** Vuelve al formulario de correo y contraseña (p. ej. si la verificación venció). */
  onCancel: () => void
}

/** Segundo paso del acceso: código de 6 dígitos del autenticador o un código de recuperación. */
export function MfaChallengeForm({ onCancel }: MfaChallengeFormProps) {
  const challenge = useMfaChallenge()
  const [useRecovery, setUseRecovery] = useState(false)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MfaCodeValues>({ resolver: zodResolver(mfaCodeSchema), defaultValues: { code: '' } })

  const switchMode = () => {
    setUseRecovery((current) => !current)
    challenge.reset()
    reset()
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => challenge.mutate(values.code))}
      className="flex flex-col gap-gutter-md"
      aria-label="Verificación en dos pasos"
    >
      {challenge.isError ? <Alert tone="error">{messageFor(challenge.error)}</Alert> : null}

      <FormField
        label={useRecovery ? 'Código de recuperación' : 'Código de verificación'}
        error={errors.code?.message}
        hint={
          useRecovery
            ? 'Usa uno de los códigos que guardaste al activar la verificación. Cada uno sirve una sola vez.'
            : 'Abre tu aplicación de autenticación e ingresa el código de 6 dígitos.'
        }
      >
        {(control) => (
          <IconInput
            {...control}
            icon="lock"
            inputMode={useRecovery ? 'text' : 'numeric'}
            autoComplete="one-time-code"
            autoFocus
            placeholder={useRecovery ? 'abcde-12345' : '123456'}
            {...register('code')}
          />
        )}
      </FormField>

      <Button type="submit" disabled={challenge.isPending} className="w-full">
        {challenge.isPending ? 'Verificando…' : 'Verificar'}
      </Button>

      <div className="flex flex-col items-center gap-gutter-sm sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={switchMode}
          className="rounded-sm font-label text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          {useRecovery ? 'Usar el código de mi aplicación' : 'Usar un código de recuperación'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-sm font-label text-label-md text-on-surface-variant hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Volver
        </button>
      </div>
    </form>
  )
}
