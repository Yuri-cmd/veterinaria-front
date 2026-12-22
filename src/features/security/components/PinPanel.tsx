import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Alert, Badge, Button, FormField, PasswordInput, Spinner } from '../../../shared/ui'
import { pinFormSchema, serverMessage, type PinFormValues } from '../api/schemas'
import { useRemovePin, usePinStatus, useSetPin } from '../api/usePin'
import { PasswordConfirmForm } from './PasswordConfirmForm'

function PinForm({ pending, error, onSubmit, onCancel }: { pending: boolean; error: unknown; onSubmit: (values: PinFormValues) => void; onCancel: () => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PinFormValues>({ resolver: zodResolver(pinFormSchema), defaultValues: { password: '', pin: '', pin_confirmation: '' } })

  const passwordError = errors.password?.message ?? (error ? serverMessage(error, 'password') : undefined)
  const pinError = errors.pin?.message ?? (error && !passwordError ? serverMessage(error, 'pin') : undefined)

  return (
    <form noValidate aria-label="Configurar PIN" onSubmit={handleSubmit(onSubmit)} className="flex max-w-md flex-col gap-gutter-md">
      {Boolean(error) && !passwordError && !pinError ? <Alert tone="error">No pudimos guardar el PIN.</Alert> : null}
      <FormField label="Contraseña" error={passwordError}>
        {(control) => <PasswordInput {...control} autoComplete="current-password" {...register('password')} />}
      </FormField>
      <FormField label="PIN nuevo (6 números)" error={pinError}>
        {(control) => <PasswordInput {...control} inputMode="numeric" maxLength={6} autoComplete="off" {...register('pin')} />}
      </FormField>
      <FormField label="Repite el PIN" error={errors.pin_confirmation?.message}>
        {(control) => <PasswordInput {...control} inputMode="numeric" maxLength={6} autoComplete="off" {...register('pin_confirmation')} />}
      </FormField>
      <div className="flex gap-gutter-sm">
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar PIN'}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

type Action = 'set' | 'remove' | null

/** PIN personal: desbloquea la pantalla de una sesión ya iniciada en este equipo. No sirve para iniciar sesión. */
export function PinPanel({ timeZone }: { timeZone: string }) {
  const status = usePinStatus()
  const setPin = useSetPin()
  const removePin = useRemovePin()
  const [action, setAction] = useState<Action>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (status.isPending) {
    return <Spinner label="Cargando…" />
  }
  if (status.isError) {
    return <Alert tone="error">No pudimos consultar el estado del PIN. Recarga la página e inténtalo de nuevo.</Alert>
  }
  const since = status.data.set_at
    ? new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeZone }).format(new Date(status.data.set_at))
    : null

  return (
    <div className="flex flex-col gap-gutter-md">
      <p className="font-body text-body-md text-on-surface-variant">
        Con un PIN de 6 números desbloqueas la pantalla sin escribir tu contraseña. Solo funciona en una sesión que ya iniciaste.
      </p>
      {notice ? <Alert tone="info">{notice}</Alert> : null}

      <div className="flex flex-wrap items-center gap-gutter-sm">
        {status.data.enabled ? <Badge tone="success">Configurado</Badge> : <Badge tone="neutral">Sin PIN</Badge>}
        {since ? <span className="font-body text-body-md text-on-surface-variant">desde el {since}</span> : null}
      </div>

      {action === null ? (
        <div className="flex flex-wrap gap-gutter-sm">
          <Button
            variant="secondary"
            onClick={() => {
              setNotice(null)
              setAction('set')
            }}
          >
            {status.data.enabled ? 'Cambiar PIN' : 'Configurar PIN'}
          </Button>
          {status.data.enabled ? (
            <Button
              variant="danger"
              onClick={() => {
                setNotice(null)
                setAction('remove')
              }}
            >
              Quitar PIN
            </Button>
          ) : null}
        </div>
      ) : null}

      {action === 'set' ? (
        <PinForm
          pending={setPin.isPending}
          error={setPin.error}
          onSubmit={(values) =>
            setPin.mutate(values, {
              onSuccess: () => {
                setNotice('El PIN quedó guardado.')
                setAction(null)
              },
            })
          }
          onCancel={() => {
            setPin.reset()
            setAction(null)
          }}
        />
      ) : null}
      {action === 'remove' ? (
        <PasswordConfirmForm
          label="Quitar PIN"
          submitLabel="Quitar PIN"
          pendingLabel="Quitando…"
          variant="danger"
          pending={removePin.isPending}
          error={removePin.error}
          onSubmit={(password) =>
            removePin.mutate(password, {
              onSuccess: () => {
                setNotice('Quitamos tu PIN.')
                setAction(null)
              },
            })
          }
          onCancel={() => {
            removePin.reset()
            setAction(null)
          }}
        />
      ) : null}
    </div>
  )
}
