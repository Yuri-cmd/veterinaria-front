import { Link } from 'react-router'
import { Icon } from '../../../shared/ui'
import { useInboxSummary } from '../api'

/** Campana de la barra superior: lleva a la bandeja y muestra cuántas cosas esperan (alertas sin confirmar + tareas). */
export function InboxBell() {
  const summary = useInboxSummary()
  const waiting = summary.data ? summary.data.unacknowledged_alerts + summary.data.pending_tasks : 0
  const label = waiting === 0 ? 'Bandeja de trabajo' : `Bandeja de trabajo: ${waiting} ${waiting === 1 ? 'pendiente' : 'pendientes'}`

  return (
    <Link
      to="/bandeja"
      aria-label={label}
      title={label}
      className="relative inline-flex size-10 items-center justify-center rounded-base text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
    >
      <Icon name="notifications" className="text-[22px]" />
      {waiting > 0 ? (
        <span
          aria-hidden="true"
          className={
            'absolute right-1 top-1 inline-flex min-w-[18px] items-center justify-center rounded-full px-1 font-label text-[11px] leading-[18px] ' +
            (summary.data && (summary.data.unacknowledged_alerts > 0 || summary.data.overdue_tasks > 0) ? 'bg-error text-on-error' : 'bg-tertiary text-on-tertiary')
          }
        >
          {waiting > 99 ? '99+' : waiting}
        </span>
      ) : null}
    </Link>
  )
}
