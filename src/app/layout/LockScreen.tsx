import { useState, type FormEvent } from 'react'
import { ApiError } from '../../shared/api'
import { useLogout, useSession, useSessionLock } from '../../shared/auth'
import { Alert, Button, FormField, Icon, PasswordInput } from '../../shared/ui'

function unlockError(error: unknown): string | undefined {
  if (!error) {
    return undefined
  }
  if (!(error instanceof ApiError)) {
    return 'No pudimos desbloquear. Revisa tu conexión e inténtalo de nuevo.'
  }
  if (error.status === 429) {
    const minutes = Math.max(1, Math.ceil((error.retryAfter ?? 60) / 60))
    return `Demasiados intentos. Inténtalo de nuevo en ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`
  }

  return error.errors.pin?.[0] ?? error.errors.password?.[0] ?? error.message
}

/**
 * Cubre toda la aplicación mientras la sesión está bloqueada. El PIN solo reabre una sesión que ya está
 * autenticada en este equipo: no sirve para iniciar sesión.
 */
export function LockScreen() {
  const { data: user } = useSession()
  const { unlock } = useSessionLock()
  const logout = useLogout()
  const hasPin = user?.security.pin_enabled ?? false
  const [withPassword, setWithPassword] = useState(!hasPin)
  const [value, setValue] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (value.trim() === '') {
      return
    }
    unlock.mutate(withPassword ? { password: value } : { pin: value }, { onError: () => setValue('') })
  }
  const error = unlockError(unlock.error)

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface p-gutter-lg">
      <article
        aria-labelledby="bloqueo-titulo"
        className="flex w-full max-w-sm flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl shadow-sm"
      >
        <header className="flex flex-col items-center gap-gutter-sm text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary">
            <Icon name="lock" className="text-[24px] text-on-primary" />
          </div>
          <h1 id="bloqueo-titulo" className="font-headline text-headline-md text-on-surface">
            Pantalla bloqueada
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {user ? `${user.name}, ` : ''}
            {withPassword ? 'ingresa tu contraseña para continuar.' : 'ingresa tu PIN para continuar.'}
          </p>
        </header>

        <form noValidate aria-label="Desbloquear" onSubmit={submit} className="flex flex-col gap-gutter-md">
          {error ? <Alert tone="error">{error}</Alert> : null}
          <FormField label={withPassword ? 'Contraseña' : 'PIN'}>
            {(control) => (
              <PasswordInput
                {...control}
                autoFocus
                value={value}
                onChange={(event) => setValue(event.target.value)}
                autoComplete={withPassword ? 'current-password' : 'off'}
                inputMode={withPassword ? 'text' : 'numeric'}
                maxLength={withPassword ? undefined : 12}
              />
            )}
          </FormField>
          <Button type="submit" disabled={unlock.isPending}>
            {unlock.isPending ? 'Verificando…' : 'Desbloquear'}
          </Button>
        </form>

        <div className="flex flex-col items-center gap-gutter-xs">
          {hasPin ? (
            <Button
              variant="secondary"
              onClick={() => {
                setWithPassword((current) => !current)
                setValue('')
                unlock.reset()
              }}
            >
              {withPassword ? 'Usar mi PIN' : 'Usar mi contraseña'}
            </Button>
          ) : null}
          <Button variant="secondary" onClick={() => logout.mutate()} disabled={logout.isPending}>
            Cambiar de usuario
          </Button>
        </div>
      </article>
    </main>
  )
}
