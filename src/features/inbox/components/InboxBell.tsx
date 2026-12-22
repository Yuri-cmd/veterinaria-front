import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Badge, Icon, Spinner } from '../../../shared/ui'
import { useInboxAlerts, useInboxSummary, useInboxTasks } from '../api'
import { PRIORITY, SEVERITY } from '../model/labels'

const PREVIEW = 4

/** Contenido del desplegable: alertas sin confirmar y tareas pendientes más importantes. Solo se consulta al abrir. */
function BellPanel({ onClose }: { onClose: () => void }) {
  const alerts = useInboxAlerts()
  const tasks = useInboxTasks('pending')

  if (alerts.isPending || tasks.isPending) {
    return (
      <div className="p-gutter-md">
        <Spinner label="Cargando…" />
      </div>
    )
  }
  if (alerts.isError || tasks.isError) {
    return <p className="p-gutter-md font-body text-body-md text-error">No pudimos cargar la bandeja.</p>
  }

  const openAlerts = alerts.data.filter((alert) => alert.requires_ack && !alert.acknowledged)
  const items = [
    ...openAlerts.map((alert) => ({ id: `a-${alert.id}`, title: alert.title, badge: SEVERITY[alert.severity], meta: 'Alerta' })),
    ...tasks.data.map((task) => ({ id: `t-${task.id}`, title: task.title, badge: PRIORITY[task.priority], meta: task.overdue ? 'Tarea vencida' : 'Tarea' })),
  ]

  return (
    <>
      {items.length === 0 ? (
        <p className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-on-surface-variant">No tienes pendientes.</p>
      ) : (
        <ul className="flex max-h-80 flex-col divide-y divide-outline-variant overflow-y-auto">
          {items.slice(0, PREVIEW).map((item) => (
            <li key={item.id}>
              <Link to="/bandeja" onClick={onClose} className="flex flex-col gap-gutter-xs px-gutter-md py-gutter-sm hover:bg-surface-container-low">
                <span className="flex items-center gap-gutter-sm">
                  <Badge tone={item.badge.tone}>{item.badge.label}</Badge>
                  <span className={item.meta === 'Tarea vencida' ? 'font-label text-label-md text-error' : 'font-label text-label-md text-on-surface-variant'}>
                    {item.meta}
                  </span>
                </span>
                <span className="font-body text-body-md text-on-surface">{item.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link
        to="/bandeja"
        onClick={onClose}
        className="block border-t border-outline-variant px-gutter-md py-gutter-sm text-center font-label text-label-lg text-primary hover:bg-surface-container-low"
      >
        {items.length > PREVIEW ? `Ver todo (${items.length})` : 'Ver todo'}
      </Link>
    </>
  )
}

/** Campana de la barra superior: abre un resumen de la bandeja; "Ver todo" lleva al módulo. */
export function InboxBell() {
  const summary = useInboxSummary()
  const { pathname } = useLocation()
  // Se guarda la ruta donde se abrió: al navegar a otra, queda cerrado sin necesidad de un efecto.
  const [openedAt, setOpenedAt] = useState<string | null>(null)
  const open = openedAt === pathname
  const setOpen = (value: boolean | ((current: boolean) => boolean)) =>
    setOpenedAt((current) => ((typeof value === 'function' ? value(current === pathname) : value) ? pathname : null))
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  const waiting = summary.data ? summary.data.unacknowledged_alerts + summary.data.pending_tasks : 0
  const urgent = summary.data ? summary.data.unacknowledged_alerts > 0 || summary.data.overdue_tasks > 0 : false
  const label = waiting === 0 ? 'Bandeja de trabajo' : `Bandeja de trabajo: ${waiting} ${waiting === 1 ? 'pendiente' : 'pendientes'}`

  useEffect(() => {
    if (!open) {
      return
    }
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpenedAt(null)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenedAt(null)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)

    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="relative inline-flex size-10 items-center justify-center rounded-base text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
      >
        <Icon name="notifications" className="text-[22px]" />
        {waiting > 0 ? (
          <span
            aria-hidden="true"
            className={
              'absolute right-1 top-1 inline-flex min-w-[18px] items-center justify-center rounded-full px-1 font-label text-[11px] leading-[18px] ' +
              (urgent ? 'bg-error text-on-error' : 'bg-tertiary text-on-tertiary')
            }
          >
            {waiting > 99 ? '99+' : waiting}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Resumen de la bandeja"
          className="absolute right-0 z-30 mt-gutter-xs w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest shadow-lg"
        >
          <div className="border-b border-outline-variant px-gutter-md py-gutter-sm font-title text-title-md text-on-surface">Bandeja de trabajo</div>
          <BellPanel onClose={() => setOpen(false)} />
        </div>
      ) : null}
    </div>
  )
}
