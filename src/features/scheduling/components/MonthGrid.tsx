import { cn } from '../../../shared/lib/cn'
import type { Appointment } from '../api'
import { formatLong, fromIso, monthGrid, todayIso } from '../dates'

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const VISIBLE = 3

interface MonthGridProps {
  /** Cualquier fecha del mes que se muestra. */
  date: string
  byDay: ReadonlyMap<string, Appointment[]>
  onPickDay: (day: string) => void
  onOpen: (appointment: Appointment) => void
}

/** Calendario del mes: cada día muestra hasta 3 citas y, si hay más, cuántas faltan; pulsar el día abre su vista detallada. */
export function MonthGrid({ date, byDay, onPickDay, onOpen }: MonthGridProps) {
  const days = monthGrid(date)
  const month = date.slice(0, 7)
  const today = todayIso()

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[44rem]">
        <div className="grid grid-cols-7 gap-px pb-gutter-xs" aria-hidden="true">
          {WEEKDAYS.map((weekday) => (
            <span key={weekday} className="px-gutter-sm font-label text-label-md text-on-surface-variant">
              {weekday}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-outline-variant bg-outline-variant">
          {days.map((day) => {
            const items = byDay.get(day) ?? []
            const inMonth = day.startsWith(month)
            const hidden = items.length - VISIBLE
            return (
              <section key={day} aria-label={formatLong(day)} className={cn('flex min-h-28 flex-col gap-gutter-xs p-gutter-xs', inMonth ? 'bg-surface-container-lowest' : 'bg-surface-container-low')}>
                <button
                  type="button"
                  onClick={() => onPickDay(day)}
                  aria-label={`Ver el ${formatLong(day)}${items.length > 0 ? `, ${items.length} ${items.length === 1 ? 'cita' : 'citas'}` : ''}`}
                  className={cn(
                    'inline-flex size-7 items-center justify-center self-start rounded-full font-label text-label-lg tabular-nums focus-visible:outline-2 focus-visible:outline-primary',
                    day === today ? 'bg-primary text-on-primary' : inMonth ? 'text-on-surface hover:bg-surface-container' : 'text-on-surface-variant hover:bg-surface-container',
                  )}
                >
                  {fromIso(day).getDate()}
                </button>
                {items.slice(0, VISIBLE).map((appointment) => {
                  const inactive = ['cancelled', 'rescheduled', 'no_show'].includes(appointment.status)
                  return (
                    <button
                      key={appointment.id}
                      type="button"
                      onClick={() => onOpen(appointment)}
                      aria-label={`Cita de ${appointment.patient.name ?? 'paciente'} a las ${appointment.start_time}`}
                      className={cn(
                        'flex min-w-0 items-center gap-gutter-xs rounded-sm px-gutter-xs py-0.5 text-left font-label text-label-md hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary',
                        inactive ? 'text-on-surface-variant line-through' : 'bg-primary-container text-on-primary-container',
                        appointment.priority === 'urgent' && !inactive && 'border-l-2 border-l-error',
                      )}
                    >
                      <span className="shrink-0 font-mono tabular-nums">{appointment.start_time}</span>
                      <span className="truncate">{appointment.patient.name}</span>
                    </button>
                  )
                })}
                {hidden > 0 && (
                  <button type="button" onClick={() => onPickDay(day)} className="self-start rounded-sm px-gutter-xs font-label text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">
                    +{hidden} más
                  </button>
                )}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
