import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Alert, Button, FormField, PasswordInput, type ButtonVariant } from '../../../shared/ui'
import { passwordSchema, serverMessage, type PasswordValues } from '../api/schemas'

export interface PasswordConfirmFormProps {
  label: string
  submitLabel: string
  pendingLabel: string
  variant?: ButtonVariant
  pending: boolean
  error: unknown
  onSubmit: (password: string) => void
  onCancel: () => void
}

/** Confirmación de una operación sensible con la contraseña de la persona. */
export function PasswordConfirmForm({ label, submitLabel, pendingLabel, variant, pending, error, onSubmit, onCancel }: PasswordConfirmFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema), defaultValues: { password: '' } })

  const passwordError = errors.password?.message ?? (error ? serverMessage(error, 'password') : undefined)

  return (
    <form noValidate aria-label={label} onSubmit={handleSubmit((values) => onSubmit(values.password))} className="flex max-w-md flex-col gap-gutter-md">
      {Boolean(error) && !passwordError ? <Alert tone="error">No pudimos completar la operación.</Alert> : null}
      <FormField label="Confirma con tu contraseña" error={passwordError}>
        {(control) => <PasswordInput {...control} autoComplete="current-password" {...register('password')} />}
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
