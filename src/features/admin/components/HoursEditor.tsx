import { useState } from 'react'
import { Alert, Button, Input } from '../../../shared/ui'
import type { HoursRange } from '../api'
import { fieldErrors, formMessage } from '../errors'

const DAYS: readonly { weekday: number; label: string }[] = [
  { weekday: 1, label: 'Lunes' },
  { weekday: 2, label: 'Martes' },
  { weekday: 3, label: 'Miércoles' },
  { weekday: 4, label: 'Jueves' },
  { weekday: 5, label: 'Viernes' },
  { weekday: 6, label: 'Sábado' },
  { weekday: 7, label: 'Domingo' },
]

const DEFAULT_RANGE = { opens_at: '09:00', closes_at: '18:00' }

interface HoursEditorProps {
  initial: HoursRange[]
  canManage: boolean
  pending: boolean
  error: unknown
  saved: boolean
  onSave: (ranges: HoursRange[]) => void
}

/** Horario semanal de la sede: uno o más tramos por día. Un día sin tramos es un día cerrado. */
export function HoursEditor({ initial, canManage, pending, error, saved, onSave }: HoursEditorProps) {
  const [ranges, setRanges] = useState<HoursRange[]>(initial)
  const message = formMessage(error)
  const serverErrors = Object.values(fieldErrors(error))

  const invalid = ranges.some((range) => range.closes_at <= range.opens_at)
  const change = (index: number, patch: Partial<HoursRange>) =>
    setRanges((current) => current.map((range, position) => (position === index ? { ...range, ...patch } : range)))

  if (!canManage) {
    return (
      <dl className="grid gap-gutter-xs sm:grid-cols-[10rem_1fr]">
        {DAYS.map((day) => {
          const rows = ranges.filter((range) => range.weekday === day.weekday)
          return (
            <div key={day.weekday} className="contents">
              <dt className="font-label text-label-lg text-on-surface">{day.label}</dt>
              <dd className="font-body text-body-md text-on-surface-variant tabular-nums">
                {rows.length === 0 ? 'Cerrado' : rows.map((row) => `${row.opens_at} – ${row.closes_at}`).join(' · ')}
              </dd>
            </div>
          )
        })}
      </dl>
    )
  }

  return (
    <form
      aria-label="Horario de atención"
      className="flex flex-col gap-gutter-md"
      onSubmit={(event) => {
        event.preventDefault()
        if (!invalid && !pending) onSave(ranges)
      }}
    >
      {message && <Alert tone="error">{message}</Alert>}
      {serverErrors.length > 0 && <Alert tone="error">{serverErrors[0]}</Alert>}
      {saved && !error && <Alert tone="info">Horario guardado.</Alert>}

      <ul className="flex flex-col gap-gutter-sm">
        {DAYS.map((day) => {
          const entries = ranges.map((range, index) => ({ range, index })).filter((entry) => entry.range.weekday === day.weekday)
          return (
            <li key={day.weekday} className="grid items-start gap-gutter-sm sm:grid-cols-[10rem_1fr]">
              <span className="pt-gutter-sm font-label text-label-lg text-on-surface">{day.label}</span>
              <div className="flex flex-col gap-gutter-xs">
                {entries.length === 0 && <span className="pt-gutter-sm font-body text-body-md text-on-surface-variant">Cerrado</span>}
                {entries.map(({ range, index }) => (
                  <div key={index} className="flex flex-wrap items-center gap-gutter-sm">
                    <Input
                      type="time"
                      aria-label={`${day.label}: abre`}
                      className="w-32"
                      value={range.opens_at}
                      onChange={(event) => change(index, { opens_at: event.target.value })}
                    />
                    <span aria-hidden="true">–</span>
                    <Input
                      type="time"
                      aria-label={`${day.label}: cierra`}
                      className="w-32"
                      value={range.closes_at}
                      aria-invalid={range.closes_at <= range.opens_at}
                      onChange={(event) => change(index, { closes_at: event.target.value })}
                    />
                    <Button
                      variant="secondary"
                      aria-label={`Quitar tramo de ${day.label}`}
                      onClick={() => setRanges((current) => current.filter((_, position) => position !== index))}
                    >
                      Quitar
                    </Button>
                  </div>
                ))}
                <div>
                  <Button
                    variant="secondary"
                    aria-label={`Agregar tramo el ${day.label.toLowerCase()}`}
                    disabled={ranges.length >= 42}
                    onClick={() => setRanges((current) => [...current, { weekday: day.weekday, ...DEFAULT_RANGE }])}
                  >
                    Agregar tramo
                  </Button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {invalid && <p className="font-label text-label-md text-error">En cada tramo, la hora de cierre debe ser posterior a la de apertura.</p>}
      <div>
        <Button type="submit" disabled={invalid || pending}>
          Guardar horario
        </Button>
      </div>
    </form>
  )
}
