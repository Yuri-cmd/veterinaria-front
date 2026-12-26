import { AlertLevelBadge } from '../../../shared/patients'
import { Badge, Icon } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import type { Admission } from '../api'
import { PRIORITY_BAR, PRIORITY_TONE, waitText } from '../labels'

interface AdmissionCardProps {
  admission: Admission
  onOpen: () => void
}

/** Una persona en la cola: prioridad a la vista, quién es, de qué viene y cuánto lleva esperando. */
export function AdmissionCard({ admission, onOpen }: AdmissionCardProps) {
  const closed = admission.status === 'done' || admission.status === 'cancelled'

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Abrir admisión de ${admission.patient.name ?? 'paciente'}`}
      className={cn(
        'flex w-full flex-col gap-gutter-xs rounded-md border border-l-4 border-outline-variant bg-surface-container-lowest p-gutter-md text-left transition-colors hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-primary',
        PRIORITY_BAR[admission.priority],
      )}
    >
      <span className="flex flex-wrap items-center justify-between gap-gutter-xs">
        <span className="flex items-center gap-gutter-xs font-title text-title-md text-on-surface">
          {admission.patient.name} <AlertLevelBadge level={admission.patient.alert_level} />
        </span>
        <Badge tone={PRIORITY_TONE[admission.priority]}>{admission.priority_label}</Badge>
      </span>
      <span className="font-body text-body-md text-on-surface-variant">Tutor: {admission.client.name ?? 'Sin titular identificado'}</span>
      {admission.visit_reason && <span className="font-body text-body-md text-on-surface">{admission.visit_reason}</span>}
      {admission.flags.length > 0 && (
        <span className="flex items-center gap-gutter-xs font-label text-label-md text-error">
          <Icon name="warning" className="text-[16px]" />
          Signos de alerta anotados
        </span>
      )}
      <span className="flex flex-wrap items-center justify-between gap-gutter-xs font-label text-label-md text-on-surface-variant">
        <span>
          Llegó {admission.arrived_time}
          {!closed && ` · ${waitText(admission.waiting_minutes)}`}
        </span>
        <span className="flex items-center gap-gutter-xs">
          {admission.status === 'waiting_care' && <Badge tone="success">Triaje hecho</Badge>}
          {admission.destination_label && <Badge>{admission.destination_label}</Badge>}
          {admission.status === 'cancelled' && <Badge tone="danger">Cancelada</Badge>}
        </span>
      </span>
    </button>
  )
}
