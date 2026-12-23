import { useState } from 'react'
import { Alert, Button, Input, Switch } from '../../../shared/ui'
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
const MAX_RANGES = 42

interface HoursEditorProps {
  initial: HoursRange[]
  canManage: boolean
  pending: boolean
  error: unknown
  saved: boolean
  onSave: (ranges: HoursRange[]) => void
}

/** Horario semanal de la sede: cada día se abre o se cierra con un interruptor y puede tener más de un tramo (p. ej. con pausa). */
export function HoursEditor({ initial, canManage, pending, error, saved, onSave }: HoursEditorProps) {
  const [ranges, setRanges] = useState<HoursRange[]>(initial)
  const [dirty, setDirty] = useState(false)
  const message = formMessage(error)
  const serverErrors = Object.values(fieldErrors(error))

  const invalid = ranges.some((range) => range.closes_at <= range.opens_at)
  const edit = (update: (current: HoursRange[]) => HoursRange[]) => {
    setRanges(update)
    setDirty(true)
  }
  const change = (index: number, patch: Partial<HoursRange>) =>
    edit((current) => current.map((range, position) => (position === index ? { ...range, ...patch } : range)))
  const rangesOf = (weekday: number) => ranges.map((range, index) => ({ range, index })).filter((entry) => entry.range.weekday === weekday)

  /** Copia los tramos del lunes a martes–viernes: el caso más común y el que más tiempo ahorra. */
  const copyMonday = () =>
    edit((current) => {
      const monday = current.filter((range) => range.weekday === 1)
      return [...current.filter((range) => range.weekday === 1 || range.weekday > 5), ...[2, 3, 4, 5].flatMap((weekday) => monday.map((range) => ({ ...range, weekday })))]
    })

  if (!canManage) {
    return (
      <dl className="grid gap-gutter-xs rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md sm:grid-cols-[10rem_1fr]">
        {DAYS.map((day) => {
          const rows = rangesOf(day.weekday)
          return (
            <div key={day.weekday} className="contents">
              <dt className="font-label text-label-lg text-on-surface">{day.label}</dt>
              <dd className="font-body text-body-md text-on-surface-variant tabular-nums">
                {rows.length === 0 ? 'Cerrado' : rows.map(({ range }) => `${range.opens_at} – ${range.closes_at}`).join(' · ')}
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
        if (!invalid && !pending) {
          onSave(ranges)
          setDirty(false)
        }
      }}
    >
      {message && <Alert tone="error">{message}</Alert>}
      {serverErrors.length > 0 && <Alert tone="error">{serverErrors[0]}</Alert>}
      {saved && !error && !dirty && <Alert tone="info">Horario guardado.</Alert>}

      <ul className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-lowest">
        {DAYS.map((day) => {
          const entries = rangesOf(day.weekday)
          const open = entries.length > 0
          return (
            <li key={day.weekday} className="grid items-start gap-x-gutter-md gap-y-gutter-xs px-gutter-md py-gutter-sm sm:grid-cols-[8rem_3rem_1fr]">
              <span className="flex min-h-[36px] items-center font-label text-label-lg text-on-surface">{day.label}</span>
              <span className="flex min-h-[36px] items-center">
                <Switch
                  aria-label={`${day.label}: abierto`}
                  checked={open}
                  onChange={(next) =>
                    edit((current) =>
                      next ? [...current, { weekday: day.weekday, ...DEFAULT_RANGE }] : current.filter((range) => range.weekday !== day.weekday),
                    )
                  }
                />
              </span>
              {open ? (
                <div className="flex flex-col gap-gutter-xs">
                  {entries.map(({ range, index }) => (
                    <div key={index} className="flex flex-wrap items-center gap-gutter-sm">
                      <Input
                        type="time"
                        aria-label={`${day.label}: abre`}
                        className="min-h-[36px]! w-28! py-gutter-xs!"
                        value={range.opens_at}
                        onChange={(event) => change(index, { opens_at: event.target.value })}
                      />
                      <span aria-hidden="true" className="text-on-surface-variant">
                        a
                      </span>
                      <Input
                        type="time"
                        aria-label={`${day.label}: cierra`}
                        className="min-h-[36px]! w-28! py-gutter-xs!"
                        value={range.closes_at}
                        aria-invalid={range.closes_at <= range.opens_at}
                        onChange={(event) => change(index, { closes_at: event.target.value })}
                      />
                      {entries.length > 1 && (
                        <Button
                          variant="danger-ghost"
                          size="sm"
                          aria-label={`Quitar tramo de ${day.label}`}
                          onClick={() => edit((current) => current.filter((_, position) => position !== index))}
                        >
                          Quitar
                        </Button>
                      )}
                    </div>
                  ))}
                  <div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Agregar tramo el ${day.label.toLowerCase()}`}
                      disabled={ranges.length >= MAX_RANGES}
                      onClick={() => edit((current) => [...current, { weekday: day.weekday, ...DEFAULT_RANGE }])}
                    >
                      + Agregar otro horario
                    </Button>
                  </div>
                </div>
              ) : (
                <span className="flex min-h-[36px] items-center font-body text-body-md text-on-surface-variant">Cerrado</span>
              )}
            </li>
          )
        })}
      </ul>

      {invalid && <p className="font-label text-label-md text-error">En cada tramo, la hora de cierre debe ser posterior a la de apertura.</p>}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <Button variant="secondary" size="sm" disabled={rangesOf(1).length === 0} onClick={copyMonday}>
          Copiar el lunes a martes–viernes
        </Button>
        <Button type="submit" disabled={invalid || pending}>
          Guardar horario
        </Button>
      </div>
    </form>
  )
}
