import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { usePermissions } from '../../../shared/auth'
import { Alert, Button, Modal, SegmentedControl, Select, Spinner } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import { useAppointmentMutations, useAppointments, useProfessionals, useResources, useWaitingList, type Appointment, type SeriesResult } from '../api'
import { AppointmentCard } from '../components/AppointmentCard'
import { AppointmentDetail } from '../components/AppointmentDetail'
import { BookingForm } from '../components/BookingForm'
import { MonthGrid } from '../components/MonthGrid'
import { SeriesSummary } from '../components/SeriesSummary'
import { WaitingListPanel } from '../components/WaitingListPanel'
import { addDays, addMonths, formatLong, formatMonth, formatRange, formatShort, monthGrid, monthStart, todayIso, weekStart } from '../dates'

type View = 'day' | 'week' | 'month'
type Mode = { kind: 'none' } | { kind: 'create' } | { kind: 'detail'; id: string } | { kind: 'waiting' } | { kind: 'series'; result: SeriesResult; firstId: string }

const ALL = ''

/** Agenda: citas del día o de la semana, filtradas por profesional o consultorio. Se agenda y se atiende desde aquí. */
export function AgendaPage() {
  const canManage = usePermissions().can('scheduling.appointment.manage')
  const [view, setView] = useState<View>('day')
  const [date, setDate] = useState(todayIso())
  const [staffId, setStaffId] = useState(ALL)
  const [resourceId, setResourceId] = useState(ALL)
  const [mode, setMode] = useState<Mode>({ kind: 'none' })
  // «Nueva cita» de la barra superior llega como ?nueva=1: se abre el formulario y se limpia el enlace.
  const [searchParams, setSearchParams] = useSearchParams()
  const wantsNew = searchParams.get('nueva') === '1' && canManage
  const [seenNew, setSeenNew] = useState(false)
  if (wantsNew !== seenNew) {
    setSeenNew(wantsNew)
    if (wantsNew) setMode({ kind: 'create' })
  }
  useEffect(() => {
    // Solo se limpia cuando ya se atendió: la sesión puede tardar en llegar y sin permiso el enlace no debe perderse.
    if (wantsNew) setSearchParams({}, { replace: true })
  }, [wantsNew, setSearchParams])
  const { book } = useAppointmentMutations()
  const professionals = useProfessionals().data ?? []
  const resources = useResources().data ?? []
  const waitingCount = (useWaitingList('waiting').data ?? []).length

  // El mes pide las 6 semanas completas que se dibujan (42 días), para que los días de relleno también muestren sus citas.
  const grid = view === 'month' ? monthGrid(date) : []
  const from = view === 'day' ? date : view === 'week' ? weekStart(date) : (grid[0] as string)
  const to = view === 'day' ? date : view === 'week' ? addDays(from, 6) : (grid[41] as string)
  const list = useAppointments(from, to, { staffId, resourceId })
  const data = list.data
  const appointments = useMemo(() => data ?? [], [data])
  const selected = mode.kind === 'detail' ? appointments.find((item) => item.id === mode.id) : undefined
  const move = (direction: 1 | -1) => setDate(view === 'month' ? addMonths(date, direction) : addDays(date, direction * (view === 'day' ? 1 : 7)))
  const unit = view === 'day' ? ['Día anterior', 'Día siguiente'] : view === 'week' ? ['Semana anterior', 'Semana siguiente'] : ['Mes anterior', 'Mes siguiente']
  const close = () => {
    book.reset()
    setMode({ kind: 'none' })
  }

  const byDay = useMemo(() => {
    const groups = new Map<string, Appointment[]>()
    for (const appointment of appointments) groups.set(appointment.date, [...(groups.get(appointment.date) ?? []), appointment])
    return groups
  }, [appointments])

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Agenda</h1>
          <p className="font-body text-body-md text-on-surface-variant">{view === 'day' ? formatLong(date) : view === 'week' ? `Semana del ${formatRange(from, to)}` : formatMonth(monthStart(date))}</p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Button variant="secondary" onClick={() => setMode({ kind: 'waiting' })}>
            {waitingCount > 0 ? `Lista de espera (${waitingCount})` : 'Lista de espera'}
          </Button>
          {canManage && (
            <Button
              onClick={() => {
                book.reset()
                setMode({ kind: 'create' })
              }}
            >
              Nueva cita
            </Button>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Button variant="secondary" size="sm" aria-label={unit[0]} onClick={() => move(-1)}>
            ‹
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setDate(todayIso())}>
            Hoy
          </Button>
          <Button variant="secondary" size="sm" aria-label={unit[1]} onClick={() => move(1)}>
            ›
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <div className="w-52">
            <Select aria-label="Profesional" value={staffId} onChange={setStaffId} options={[{ value: ALL, label: 'Todos los profesionales' }, ...professionals.map((item) => ({ value: item.id, label: item.name }))]} />
          </div>
          <div className="w-52">
            <Select aria-label="Consultorio o recurso" value={resourceId} onChange={setResourceId} options={[{ value: ALL, label: 'Todos los consultorios' }, ...resources.map((item) => ({ value: item.id, label: item.name }))]} />
          </div>
          <SegmentedControl
            label="Vista del calendario"
            value={view}
            onChange={(value) => setView(value as View)}
            options={[
              { value: 'day', label: 'Día' },
              { value: 'week', label: 'Semana' },
              { value: 'month', label: 'Mes' },
            ]}
          />
        </div>
      </div>

      {mode.kind === 'create' && (
        <Modal label="Nueva cita" onClose={close}>
          <BookingForm
            date={date < todayIso() ? todayIso() : date}
            pending={book.isPending}
            error={book.error}
            onCancel={close}
            onSubmit={(input) =>
              book.mutate(input, {
                onSuccess: ({ appointment, series }) => {
                  setDate(appointment.date)
                  setMode(series && series.skipped.length > 0 ? { kind: 'series', result: series, firstId: appointment.id } : { kind: 'detail', id: appointment.id })
                },
              })
            }
          />
        </Modal>
      )}
      {mode.kind === 'series' && (
        <Modal label="Citas agendadas" onClose={close}>
          <SeriesSummary result={mode.result} onContinue={() => setMode({ kind: 'detail', id: mode.firstId })} />
        </Modal>
      )}
      {mode.kind === 'waiting' && (
        <Modal label="Lista de espera" onClose={close}>
          <WaitingListPanel
            canManage={canManage}
            onClose={close}
            onBooked={(booked) => {
              setDate(booked)
              setView('day')
              close()
            }}
          />
        </Modal>
      )}
      {selected && (
        <Modal label={`Cita de ${selected.patient.name ?? 'paciente'}`} onClose={close}>
          <AppointmentDetail key={`${selected.id}-${selected.lock_version}`} appointment={selected} onClose={close} />
        </Modal>
      )}

      {list.isError && <Alert tone="error">No se pudo cargar la agenda. Inténtalo de nuevo.</Alert>}

      {list.isLoading ? (
        <Spinner />
      ) : view === 'day' ? (
        appointments.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">No hay citas este día{staffId || resourceId ? ' con esos filtros' : ''}.</p>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {appointments.map((appointment) => (
              <li key={appointment.id}>
                <AppointmentCard appointment={appointment} onOpen={() => setMode({ kind: 'detail', id: appointment.id })} />
              </li>
            ))}
          </ul>
        )
      ) : view === 'month' ? (
        <MonthGrid
          date={date}
          byDay={byDay}
          onPickDay={(day) => {
            setDate(day)
            setView('day')
          }}
          onOpen={(appointment) => setMode({ kind: 'detail', id: appointment.id })}
        />
      ) : (
        <div className="grid gap-gutter-md md:grid-cols-7">
          {Array.from({ length: 7 }, (_, index) => addDays(from, index)).map((day) => (
            <section key={day} aria-label={formatLong(day)} className="flex flex-col gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setDate(day)
                  setView('day')
                }}
                className={cn(
                  'rounded-md px-gutter-sm py-gutter-xs text-left font-label text-label-lg focus-visible:outline-2 focus-visible:outline-primary',
                  day === todayIso() ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface hover:bg-surface-container',
                )}
              >
                {formatShort(day)}
              </button>
              {(byDay.get(day) ?? []).length === 0 ? (
                <p className="px-gutter-sm font-body text-label-md text-on-surface-variant">Sin citas</p>
              ) : (
                (byDay.get(day) ?? []).map((appointment) => <AppointmentCard key={appointment.id} compact appointment={appointment} onOpen={() => setMode({ kind: 'detail', id: appointment.id })} />)
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
