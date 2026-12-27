import { AlertLevelBadge } from '../../../shared/patients'
import { Badge } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import type { Appointment } from '../api'
import { STATUS_TONE } from '../labels'
import { dragProps } from '../drag'

interface AppointmentCardProps {
  appointment: Appointment
  onOpen: () => void
  /** En la semana cada día es una columna angosta: solo hora, paciente y estado. */
  compact?: boolean
  /** Se puede arrastrar a otro día para reprogramarla. */
  movable?: boolean
}

/** Una cita en el calendario: hora, paciente (con su alerta), servicio y estado. Al pulsarla se abre su detalle. */
export function AppointmentCard({ appointment, onOpen, compact = false, movable = false }: AppointmentCardProps) {
  const inactive = ['cancelled', 'rescheduled', 'no_show'].includes(appointment.status)
  const who = [appointment.staff?.name, appointment.resource?.name].filter(Boolean).join(' · ')

  return (
    <button
      type="button"
      onClick={onOpen}
      {...dragProps(appointment.id, movable)}
      aria-label={`Cita de ${appointment.patient.name ?? 'paciente'} a las ${appointment.start_time}`}
      className={cn(
        'flex w-full flex-col gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md text-left hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-primary',
        inactive && 'opacity-60',
        appointment.priority === 'urgent' && 'border-l-4 border-l-error',
      )}
    >
      <span className="flex flex-wrap items-center justify-between gap-gutter-xs">
        <span className="font-mono text-mono-md tabular-nums text-on-surface">
          {appointment.start_time} – {appointment.end_time}
        </span>
        <Badge tone={STATUS_TONE[appointment.status]}>{appointment.status_label}</Badge>
      </span>
      <span className="flex flex-wrap items-center gap-gutter-xs">
        <span className="font-title text-title-md text-on-surface">{appointment.patient.name}</span>
        <AlertLevelBadge level={appointment.patient.alert_level} />
      </span>
      {!compact && (
        <span className="font-body text-body-md text-on-surface-variant">
          {appointment.service.name} · Tutor: {appointment.client.name}
          {who && <> · {who}</>}
        </span>
      )}
      {compact && <span className="font-body text-label-md text-on-surface-variant">{appointment.service.name}</span>}
    </button>
  )
}
