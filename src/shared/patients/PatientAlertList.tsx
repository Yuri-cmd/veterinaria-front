import { Badge, Icon } from '../ui'
import type { BadgeTone } from '../ui'
import { cn } from '../lib/cn'
import { SEVERITY_ALERT_LABEL, type AlertSeverity, type PatientAlert } from './alerts'

const TONE: Record<AlertSeverity, BadgeTone> = { info: 'neutral', warning: 'warning', critical: 'danger' }

const ROW: Record<AlertSeverity, string> = {
  critical: 'bg-error-container text-on-error-container',
  warning: 'bg-tertiary-container text-on-tertiary',
  info: 'bg-surface-container text-on-surface',
}

interface PatientAlertListProps {
  alerts: readonly PatientAlert[]
  /** `banner`: una fila por alerta, bien visible (ficha, admisión). `chips`: etiquetas compactas (agenda, listas). */
  variant?: 'banner' | 'chips'
}

/** Organismo compartido: alertas de un paciente. No pinta nada si no hay alertas. */
export function PatientAlertList({ alerts, variant = 'banner' }: PatientAlertListProps) {
  if (alerts.length === 0) return null

  if (variant === 'chips') {
    return (
      <ul aria-label="Alertas del paciente" className="flex flex-wrap gap-gutter-xs">
        {alerts.map((alert) => (
          <li key={`${alert.origin}-${alert.id}`}>
            <Badge tone={TONE[alert.severity]}>{alert.title}</Badge>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ul aria-label="Alertas del paciente" className="flex flex-col gap-gutter-xs">
      {alerts.map((alert) => (
        <li key={`${alert.origin}-${alert.id}`} className={cn('flex items-start gap-gutter-sm rounded px-gutter-md py-gutter-sm', ROW[alert.severity])}>
          <Icon name={alert.severity === 'info' ? 'info' : 'warning'} className="mt-0.5 text-[20px]" />
          <span className="flex flex-col">
            <span className="font-label text-label-lg">
              <span className="sr-only">{SEVERITY_ALERT_LABEL[alert.severity]}: </span>
              {alert.title}
            </span>
            {alert.detail && <span className="font-body text-body-md">{alert.detail}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Marca para listas: la alerta más importante del paciente (viene en el listado del servidor). */
export function AlertLevelBadge({ level }: { level: AlertSeverity | null | undefined }) {
  if (!level) return null

  return (
    <Badge tone={TONE[level]} title={`Tiene alertas: ${SEVERITY_ALERT_LABEL[level].toLowerCase()}`}>
      <span className="inline-flex items-center gap-1">
        <Icon name="warning" className="text-[14px]" />
        {SEVERITY_ALERT_LABEL[level]}
      </span>
    </Badge>
  )
}
