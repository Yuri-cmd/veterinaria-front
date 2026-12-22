import { ApiError } from '../../../shared/api'
import { Alert, Badge, Button, Spinner } from '../../../shared/ui'
import { useAcknowledgeAlert, useInboxAlerts } from '../api'
import { SEVERITY, momentLabel } from '../model/labels'

/** Alertas vigentes. Las que piden acuse se confirman aquí; queda registrado quién y cuándo. */
export function AlertList({ timeZone }: { timeZone: string }) {
  const alerts = useInboxAlerts()
  const acknowledge = useAcknowledgeAlert()

  if (alerts.isPending) {
    return <Spinner label="Cargando alertas…" />
  }
  if (alerts.isError) {
    return <Alert tone="error">No pudimos cargar las alertas. Recarga la página e inténtalo de nuevo.</Alert>
  }
  if (alerts.data.length === 0) {
    return <p className="font-body text-body-md text-on-surface-variant">No tienes alertas.</p>
  }

  return (
    <div className="flex flex-col gap-gutter-sm">
      {acknowledge.error instanceof ApiError ? <Alert tone="error">No pudimos confirmar la alerta. Inténtalo de nuevo.</Alert> : null}
      <ul className="flex flex-col divide-y divide-outline-variant">
        {alerts.data.map((alert) => (
          <li key={alert.id} className="flex flex-col gap-gutter-sm py-gutter-md sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <Badge tone={SEVERITY[alert.severity].tone}>{SEVERITY[alert.severity].label}</Badge>
                <span className={alert.acknowledged ? 'font-title text-title-md text-on-surface-variant' : 'font-title text-title-md text-on-surface'}>
                  {alert.title}
                </span>
              </div>
              {alert.body ? <p className="font-body text-body-md text-on-surface-variant">{alert.body}</p> : null}
              {alert.created_at ? (
                <span className="font-label text-label-md text-on-surface-variant">{momentLabel(alert.created_at, timeZone)}</span>
              ) : null}
            </div>
            {alert.requires_ack && !alert.acknowledged ? (
              <Button
                variant="secondary"
                aria-label={`Confirmar recepción: ${alert.title}`}
                disabled={acknowledge.isPending}
                onClick={() => acknowledge.mutate(alert)}
              >
                Confirmar recepción
              </Button>
            ) : alert.acknowledged ? (
              <Badge tone="success">Confirmada</Badge>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  )
}
