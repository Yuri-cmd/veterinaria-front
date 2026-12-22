import { useState } from 'react'
import { Alert, Badge, Button } from '../../../shared/ui'
import { useDisableMfa, useRegenerateRecoveryCodes, type MfaStatus } from '../api/useMfa'
import { PasswordAndCodeForm } from './PasswordAndCodeForm'

export interface MfaEnabledPanelProps {
  status: MfaStatus
  timeZone: string
  onNewCodes: (codes: string[]) => void
}

function formatDate(iso: string | null, timeZone: string): string | null {
  return iso ? new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeZone }).format(new Date(iso)) : null
}

type Action = 'regenerate' | 'disable' | null

/** MFA activa: estado, códigos de recuperación restantes y las dos operaciones sensibles. */
export function MfaEnabledPanel({ status, timeZone, onNewCodes }: MfaEnabledPanelProps) {
  const [action, setAction] = useState<Action>(null)
  const disable = useDisableMfa()
  const regenerate = useRegenerateRecoveryCodes()
  const since = formatDate(status.enabled_at, timeZone)
  const remaining = status.recovery_codes_remaining ?? 0

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <Badge tone="success">Activada</Badge>
        {since ? <span className="font-body text-body-md text-on-surface-variant">desde el {since}</span> : null}
      </div>

      <p className="font-body text-body-md text-on-surface">
        Te quedan <strong className="tabular-nums">{remaining}</strong>{' '}
        {remaining === 1 ? 'código de recuperación' : 'códigos de recuperación'}.
      </p>
      {remaining <= 2 ? <Alert tone="error">Te quedan pocos códigos. Genera nuevos antes de quedarte sin acceso.</Alert> : null}

      {action === null ? (
        <div className="flex flex-wrap gap-gutter-sm">
          <Button variant="secondary" onClick={() => setAction('regenerate')}>
            Generar nuevos códigos
          </Button>
          <Button variant="danger" onClick={() => setAction('disable')}>
            Desactivar
          </Button>
        </div>
      ) : null}
      {action === null && status.required ? (
        <p className="font-label text-label-md text-on-surface-variant">
          Tu rol exige la verificación en dos pasos: si el administrador la tiene obligatoria, no podrás desactivarla.
        </p>
      ) : null}

      {action === 'regenerate' ? (
        <PasswordAndCodeForm
          label="Generar nuevos códigos de recuperación"
          submitLabel="Generar códigos"
          pendingLabel="Generando…"
          pending={regenerate.isPending}
          error={regenerate.error}
          onSubmit={(values) => regenerate.mutate(values, { onSuccess: onNewCodes })}
          onCancel={() => {
            regenerate.reset()
            setAction(null)
          }}
        />
      ) : null}

      {action === 'disable' ? (
        <PasswordAndCodeForm
          label="Desactivar verificación en dos pasos"
          submitLabel="Desactivar"
          pendingLabel="Desactivando…"
          variant="danger"
          pending={disable.isPending}
          error={disable.error}
          onSubmit={(values) => disable.mutate(values, { onSuccess: () => setAction(null) })}
          onCancel={() => {
            disable.reset()
            setAction(null)
          }}
        />
      ) : null}
    </div>
  )
}
