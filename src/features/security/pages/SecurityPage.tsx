import { useState } from 'react'
import { useSession } from '../../../shared/auth'
import { Alert, Spinner } from '../../../shared/ui'
import { useMfaStatus } from '../api/useMfa'
import { MfaEnabledPanel } from '../components/MfaEnabledPanel'
import { MfaSetupWizard } from '../components/MfaSetupWizard'
import { PinPanel } from '../components/PinPanel'
import { RecoveryCodesPanel } from '../components/RecoveryCodesPanel'
import { SessionsPanel } from '../components/SessionsPanel'

/** Seguridad de la propia cuenta: verificación en dos pasos (TOTP) y códigos de recuperación. */
export function SecurityPage() {
  const { data: user } = useSession()
  const status = useMfaStatus()
  const timeZone = user?.organization?.timezone ?? 'America/Lima'
  // Los códigos nuevos solo existen aquí: se quedan en pantalla hasta que la persona confirme que los guardó.
  const [freshCodes, setFreshCodes] = useState<string[] | null>(null)

  return (
    <>
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-on-surface">Seguridad de la cuenta</h1>
        <p className="font-body text-body-md text-on-surface-variant">Protege tu acceso, revisa dónde tienes la sesión abierta y desbloquea la pantalla con un PIN.</p>
      </header>

      {user?.mfa.enrollment_required ? (
        <Alert tone="error">
          Tu rol exige la verificación en dos pasos. Actívala para seguir usando el sistema.
        </Alert>
      ) : null}

      <section
        aria-labelledby="mfa-titulo"
        className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg"
      >
        <h2 id="mfa-titulo" className="font-title text-title-lg text-on-surface">
          Verificación en dos pasos
        </h2>

        {freshCodes ? (
          <RecoveryCodesPanel codes={freshCodes} onDone={() => setFreshCodes(null)} />
        ) : status.isPending ? (
          <Spinner label="Cargando…" />
        ) : status.isError ? (
          <Alert tone="error">No pudimos consultar el estado. Recarga la página e inténtalo de nuevo.</Alert>
        ) : status.data.enabled ? (
          <MfaEnabledPanel status={status.data} timeZone={timeZone} onNewCodes={setFreshCodes} />
        ) : (
          <MfaSetupWizard onActivated={setFreshCodes} />
        )}
      </section>

      <section
        aria-labelledby="sesiones-titulo"
        className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg"
      >
        <h2 id="sesiones-titulo" className="font-title text-title-lg text-on-surface">
          Sesiones activas
        </h2>
        <SessionsPanel timeZone={timeZone} />
      </section>

      <section
        aria-labelledby="pin-titulo"
        className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg"
      >
        <h2 id="pin-titulo" className="font-title text-title-lg text-on-surface">
          PIN de desbloqueo
        </h2>
        <PinPanel timeZone={timeZone} />
      </section>
    </>
  )
}
