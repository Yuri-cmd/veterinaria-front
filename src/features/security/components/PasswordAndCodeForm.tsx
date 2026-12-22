import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Alert, Button, FormField, IconInput, PasswordInput, type ButtonVariant } from '../../../shared/ui'
import { passwordAndCodeSchema, serverMessage, type PasswordAndCodeValues } from '../api/schemas'

export interface PasswordAndCodeFormProps {
  label: string
  submitLabel: string
  pendingLabel: string
  variant?: ButtonVariant
  pending: boolean
  error: unknown
  onSubmit: (values: PasswordAndCodeValues) => void
  onCancel: () => void
}

/** Operaciones sensibles sobre MFA: piden la contraseña y un código vigente otra vez. */
export function PasswordAndCodeForm({ label, submitLabel, pendingLabel, variant, pending, error, onSubmit, onCancel }: PasswordAndCodeFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PasswordAndCodeValues>({ resolver: zodResolver(passwordAndCodeSchema), defaultValues: { password: '', code: '' } })

  const passwordError = errors.password?.message ?? (error ? serverMessage(error, 'password') : undefined)
  const codeError = errors.code?.message ?? (error && !passwordError ? serverMessage(error, 'code') : undefined)

  return (
    <form noValidate aria-label={label} onSubmit={handleSubmit(onSubmit)} className="flex max-w-md flex-col gap-gutter-md">
      {Boolean(error) && !passwordError && !codeError ? <Alert tone="error">No pudimos completar la operación.</Alert> : null}
      <FormField label="Contraseña" error={passwordError}>
        {(control) => <PasswordInput {...control} autoComplete="current-password" {...register('password')} />}
      </FormField>
      <FormField label="Código de tu aplicación o de recuperación" error={codeError}>
        {(control) => <IconInput {...control} icon="lock" autoComplete="one-time-code" {...register('code')} />}
      </FormField>
      <div className="flex gap-gutter-sm">
        <Button type="submit" variant={variant} disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
