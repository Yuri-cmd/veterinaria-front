import { useState } from 'react'
import { Alert, Badge, Button, Spinner } from '../../../shared/ui'
import { useActiveSessions, useRevokeOtherSessions, useRevokeSession, type ActiveSession } from '../api/useSessions'
import { PasswordConfirmForm } from './PasswordConfirmForm'

function formatMoment(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(iso))
}

type Pending = { kind: 'one'; session: ActiveSession } | { kind: 'others' } | null

/** Dispositivos con la sesión abierta. Cerrar una ajena exige la contraseña. */
export function SessionsPanel({ timeZone }: { timeZone: string }) {
  const sessions = useActiveSessions()
  const revokeOne = useRevokeSession()
  const revokeOthers = useRevokeOtherSessions()
  const [pending, setPending] = useState<Pending>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const cancel = () => {
    revokeOne.reset()
    revokeOthers.reset()
    setPending(null)
  }

  if (sessions.isPending) {
    return <Spinner label="Cargando…" />
  }
  if (sessions.isError) {
    return <Alert tone="error">No pudimos consultar tus sesiones. Recarga la página e inténtalo de nuevo.</Alert>
  }
  const others = sessions.data.filter((session) => !session.current)

  return (
    <div className="flex flex-col gap-gutter-md">
      {notice ? <Alert tone="info">{notice}</Alert> : null}

      <ul className="flex flex-col divide-y divide-outline-variant">
        {sessions.data.map((session) => (
          <li key={session.id} className="flex flex-col gap-gutter-sm py-gutter-md sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <span className="font-title text-title-md text-on-surface">{session.device}</span>
                {session.current ? <Badge tone="success">Este dispositivo</Badge> : null}
              </div>
              <span className="font-label text-label-md text-on-surface-variant">
                {session.ip ? <span className="font-mono text-mono-md">{session.ip}</span> : null}
                {session.ip ? ' · ' : ''}
                Última actividad: {formatMoment(session.last_seen_at, timeZone)}
              </span>
            </div>
            {!session.current ? (
              <Button
                variant="secondary"
                aria-label={`Cerrar la sesión de ${session.device}`}
                onClick={() => {
                  setNotice(null)
                  setPending({ kind: 'one', session })
                }}
              >
                Cerrar sesión
              </Button>
            ) : null}
          </li>
        ))}
      </ul>

      {pending === null && others.length > 0 ? (
        <div>
          <Button
            variant="danger"
            onClick={() => {
              setNotice(null)
              setPending({ kind: 'others' })
            }}
          >
            Cerrar las demás sesiones
          </Button>
        </div>
      ) : null}
      {others.length === 0 ? <p className="font-body text-body-md text-on-surface-variant">No hay otras sesiones abiertas.</p> : null}

      {pending?.kind === 'one' ? (
        <PasswordConfirmForm
          label={`Cerrar la sesión de ${pending.session.device}`}
          submitLabel="Cerrar sesión"
          pendingLabel="Cerrando…"
          variant="danger"
          pending={revokeOne.isPending}
          error={revokeOne.error}
          onSubmit={(password) =>
            revokeOne.mutate(
              { id: pending.session.id, password },
              {
                onSuccess: () => {
                  setNotice('La sesión se cerró.')
                  setPending(null)
                },
              },
            )
          }
          onCancel={cancel}
        />
      ) : null}
      {pending?.kind === 'others' ? (
        <PasswordConfirmForm
          label="Cerrar las demás sesiones"
          submitLabel="Cerrar las demás"
          pendingLabel="Cerrando…"
          variant="danger"
          pending={revokeOthers.isPending}
          error={revokeOthers.error}
          onSubmit={(password) =>
            revokeOthers.mutate(password, {
              onSuccess: (count) => {
                setNotice(count === 1 ? 'Se cerró 1 sesión.' : `Se cerraron ${count} sesiones.`)
                setPending(null)
              },
            })
          }
          onCancel={cancel}
        />
      ) : null}
    </div>
  )
}
