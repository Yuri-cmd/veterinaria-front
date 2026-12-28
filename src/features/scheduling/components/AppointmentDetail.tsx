import { useState, type FormEvent } from 'react'
import { fieldErrors } from '../../../shared/api'
import { usePermissions } from '../../../shared/auth'
import { PatientAlertList, usePatientAlerts } from '../../../shared/patients'
import { Alert, Badge, Button, FormField, Input, Select, Spinner, Textarea } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import { bookingMessage, useAppointmentMutations, useReasons, useSlots, type Appointment } from '../api'
import { formatLong, todayIso } from '../dates'
import { ACTION_LABEL, CHANNEL_LABEL, REASON_STATES, STATUS_TONE } from '../labels'
import { RemindersBlock } from './RemindersBlock'
import { SeriesScope } from './SeriesScope'
import type { SeriesScopeValue } from '../series'

interface AppointmentDetailProps {
  appointment: Appointment
  onClose: () => void
  /** Llega al arrastrar la cita a otro día: abre «Reprogramar» con ese día ya elegido. */
  rescheduleTo?: string
}

type Step = 'view' | 'cancel' | 'no_show' | 'reschedule'

/** Detalle de una cita y lo que se puede hacer con ella según su estado; cancelar, inasistencia y reprogramar piden su motivo. */
/**
 * Cierra el detalle cuando el cambio terminó bien. Se usa la promesa y no `mutate(…, { onSuccess })` porque al refrescarse
 * la agenda el detalle se vuelve a montar (su `key` lleva la versión de la cita) y TanStack Query descarta los callbacks
 * de una instancia que ya no existe: el cambio se guardaba pero la ventana quedaba abierta. Los errores se muestran con `mutation.error`.
 */
function closeAfter(done: Promise<unknown>, close: () => void) {
  done.then(close, () => undefined)
}

export function AppointmentDetail({ appointment, onClose, rescheduleTo }: AppointmentDetailProps) {
  const permissions = usePermissions()
  const canManage = permissions.can('scheduling.appointment.manage')
  const { transition, reschedule, arrive } = useAppointmentMutations()
  const alerts = usePatientAlerts(appointment.patient.id)
  const [step, setStep] = useState<Step>(rescheduleTo !== undefined && appointment.allowed_next.some((next) => next.value === 'rescheduled') ? 'reschedule' : 'view')
  const direct = appointment.allowed_next.filter((next) => !REASON_STATES.includes(next.value))
  const canCancel = appointment.allowed_next.some((next) => next.value === 'cancelled')
  const canNoShow = appointment.allowed_next.some((next) => next.value === 'no_show')
  const canReschedule = appointment.allowed_next.some((next) => next.value === 'rescheduled')
  const canArrive =
    permissions.can('admission.admission.manage') &&
    appointment.date === todayIso() &&
    ['requested', 'pending', 'confirmed'].includes(appointment.status)
  const back = () => {
    transition.reset()
    reschedule.reset()
    arrive.reset()
    setStep('view')
  }

  return (
    <div className="flex w-full max-w-2xl flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-headline-md text-on-surface">{appointment.patient.name}</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            {formatLong(appointment.date)} · {appointment.start_time} – {appointment.end_time}
          </p>
          {appointment.series && (
            <p className="font-label text-label-md text-on-surface-variant">
              Control periódico: cita {appointment.series.position} de {appointment.series.total}
            </p>
          )}
        </div>
        <Badge tone={STATUS_TONE[appointment.status]}>{appointment.status_label}</Badge>
      </header>

      <PatientAlertList alerts={alerts.data ?? []} />

      {step === 'view' && (
        <>
          <dl className="grid gap-gutter-md font-body text-body-md sm:grid-cols-2">
            <Row label="Servicio" value={appointment.service.name} />
            <Row label="Tutor" value={appointment.client.name} />
            <Row label="Profesional" value={appointment.staff?.name ?? 'Sin asignar'} />
            <Row label="Consultorio o recurso" value={appointment.resource?.name ?? 'Sin asignar'} />
            <Row label="Código" value={appointment.code} />
            <Row label="Reservada por" value={CHANNEL_LABEL[appointment.channel]} />
            {appointment.visit_reason && <Row label="Motivo de la visita" value={appointment.visit_reason} wide />}
            {appointment.status_reason && <Row label="Motivo del cambio" value={appointment.status_reason} wide />}
            {appointment.priority === 'urgent' && <Row label="Prioridad" value="Urgente" wide />}
          </dl>

          <RemindersBlock appointment={appointment} canManage={canManage} />

          {transition.error && <Alert tone="error">{bookingMessage(transition.error)}</Alert>}
          {arrive.error && <Alert tone="error">{bookingMessage(arrive.error)}</Alert>}

          {canArrive && (
            <div className="flex flex-wrap items-center justify-between gap-gutter-md rounded-lg bg-surface-container-low p-gutter-md">
              <p className="font-body text-body-md text-on-surface-variant">¿Ya llegó el paciente? Pasa a la cola de espera de Admisión.</p>
              <Button disabled={arrive.isPending} onClick={() => closeAfter(arrive.mutateAsync(appointment.id), onClose)}>
                Registrar llegada
              </Button>
            </div>
          )}

          {canManage && appointment.allowed_next.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-gutter-md border-t border-outline-variant pt-gutter-md">
              <div className="flex flex-wrap gap-gutter-sm">
                {direct.map((next, index) => (
                  <Button
                    key={next.value}
                    variant={index === 0 ? 'primary' : 'secondary'}
                    disabled={transition.isPending}
                    onClick={() => closeAfter(transition.mutateAsync({ id: appointment.id, to: next.value, lockVersion: appointment.lock_version }), onClose)}
                  >
                    {ACTION_LABEL[next.value] ?? next.label}
                  </Button>
                ))}
                {canReschedule && (
                  <Button variant="secondary" onClick={() => setStep('reschedule')}>
                    Reprogramar
                  </Button>
                )}
              </div>
              <div className="flex gap-gutter-xs">
                {canNoShow && (
                  <Button variant="danger-ghost" size="sm" onClick={() => setStep('no_show')}>
                    No asistió
                  </Button>
                )}
                {canCancel && (
                  <Button variant="danger-ghost" size="sm" onClick={() => setStep('cancel')}>
                    Cancelar cita
                  </Button>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {step === 'cancel' && <ReasonStep appointment={appointment} category="appointment_cancellation" title="Cancelar la cita" confirmLabel="Cancelar cita" to="cancelled" onBack={back} onDone={onClose} />}
      {step === 'no_show' && <ReasonStep appointment={appointment} category="appointment_no_show" title="Registrar inasistencia" confirmLabel="Registrar inasistencia" to="no_show" onBack={back} onDone={onClose} />}
      {step === 'reschedule' && <RescheduleStep appointment={appointment} initialDate={rescheduleTo} onBack={back} onDone={onClose} />}

      {step === 'view' && (
        <footer className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
        </footer>
      )}
    </div>
  )
}

function Row({ label, value, wide = false }: { label: string; value: string | null; wide?: boolean }) {
  return (
    <div className={cn('flex flex-col', wide && 'sm:col-span-2')}>
      <dt className="font-label text-label-md text-on-surface-variant">{label}</dt>
      <dd className="text-on-surface">{value ?? '—'}</dd>
    </div>
  )
}

interface ReasonStepProps {
  appointment: Appointment
  category: 'appointment_cancellation' | 'appointment_no_show'
  title: string
  confirmLabel: string
  to: 'cancelled' | 'no_show'
  onBack: () => void
  onDone: () => void
}

function ReasonStep({ appointment, category, title, confirmLabel, to, onBack, onDone }: ReasonStepProps) {
  const reasons = useReasons(category)
  const { transition, cancelSeries } = useAppointmentMutations()
  const [scope, setScope] = useState<SeriesScopeValue>('one')
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const [missing, setMissing] = useState('')
  const action = scope === 'following' && to === 'cancelled' ? cancelSeries : transition
  const chosen = (reasons.data ?? []).find((reason) => reason.code === code)
  const errors = fieldErrors(action.error)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!code) return setMissing('Elige un motivo.')
    if (chosen?.requires_note && note.trim() === '') return setMissing('Cuéntanos el detalle.')
    setMissing('')
    if (scope === 'following' && to === 'cancelled') {
      closeAfter(cancelSeries.mutateAsync({ id: appointment.id, lockVersion: appointment.lock_version, reasonCode: code, reasonNote: note.trim() || undefined }), onDone)
      return
    }
    closeAfter(transition.mutateAsync({ id: appointment.id, to, lockVersion: appointment.lock_version, reasonCode: code, reasonNote: note.trim() || undefined }), onDone)
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-gutter-md border-t border-outline-variant pt-gutter-md">
      <h3 className="font-title text-title-lg text-on-surface">{title}</h3>
      {to === 'cancelled' && <SeriesScope appointment={appointment} value={scope} onChange={setScope} />}
      {reasons.isLoading ? (
        <Spinner />
      ) : (
        <>
          <FormField label="Motivo" error={errors.reason_code ?? (!code ? missing : undefined)}>
            {(control) => <Select {...control} placeholder="Elige un motivo" value={code} onChange={setCode} options={(reasons.data ?? []).map((reason) => ({ value: reason.code, label: reason.label }))} />}
          </FormField>
          {chosen?.requires_note && (
            <FormField label="Detalle" error={errors.reason_note ?? (code ? missing : undefined)}>
              {(control) => <Textarea {...control} rows={2} maxLength={240} value={note} onChange={(event) => setNote(event.target.value)} />}
            </FormField>
          )}
        </>
      )}
      {action.error && !errors.reason_code && !errors.reason_note && <Alert tone="error">{bookingMessage(action.error)}</Alert>}
      <div className="flex items-center justify-between gap-gutter-md">
        <Button variant="secondary" onClick={onBack}>
          Volver
        </Button>
        <Button type="submit" variant="danger" disabled={action.isPending}>
          {action.isPending ? 'Guardando…' : scope === 'following' ? 'Cancelar la serie' : confirmLabel}
        </Button>
      </div>
    </form>
  )
}

function RescheduleStep({ appointment, initialDate, onBack, onDone }: { appointment: Appointment; initialDate?: string; onBack: () => void; onDone: () => void }) {
  const reasons = useReasons('appointment_cancellation')
  const { reschedule, rescheduleSeries } = useAppointmentMutations()
  const [scope, setScope] = useState<SeriesScopeValue>('one')
  const action = scope === 'following' ? rescheduleSeries : reschedule
  const [date, setDate] = useState(initialDate ?? appointment.date)
  const [time, setTime] = useState('')
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const [missing, setMissing] = useState<Record<string, string>>({})
  const slots = useSlots({ date, serviceId: appointment.service.id, staffId: appointment.staff?.id ?? '', resourceId: appointment.resource?.id ?? '' })
  const chosen = (reasons.data ?? []).find((reason) => reason.code === code)
  const errors = { ...missing, ...fieldErrors(action.error) }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problems: Record<string, string> = {}
    if (!time) problems.start_time = 'Elige la nueva hora.'
    if (!code) problems.reason_code = 'Elige un motivo.'
    else if (chosen?.requires_note && note.trim() === '') problems.reason_note = 'Cuéntanos el detalle.'
    setMissing(problems)
    if (Object.keys(problems).length > 0) return
    closeAfter(action.mutateAsync({ id: appointment.id, lockVersion: appointment.lock_version, date, startTime: time, reasonCode: code, reasonNote: note.trim() || undefined }), onDone)
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-gutter-md border-t border-outline-variant pt-gutter-md">
      <h3 className="font-title text-title-lg text-on-surface">Reprogramar la cita</h3>
      <SeriesScope appointment={appointment} value={scope} onChange={setScope} />
      <FormField label="Nuevo día" error={errors.date}>
        {(control) => (
          <Input
            {...control}
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value)
              setTime('')
            }}
          />
        )}
      </FormField>
      <FormField label="Nueva hora" error={errors.start_time}>
        {() =>
          slots.isLoading ? (
            <Spinner />
          ) : (slots.data?.slots ?? []).length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">No quedan horas libres ese día. Prueba con otro.</p>
          ) : (
            <div role="group" aria-label="Horas libres" className="flex flex-wrap gap-gutter-xs">
              {(slots.data?.slots ?? []).map((slot) => (
                <button
                  key={slot.start}
                  type="button"
                  aria-pressed={time === slot.start}
                  onClick={() => setTime(slot.start)}
                  className={cn(
                    'rounded-full px-gutter-md py-gutter-xs font-mono text-mono-md tabular-nums focus-visible:outline-2 focus-visible:outline-primary',
                    time === slot.start ? 'bg-primary text-on-primary' : 'border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low',
                  )}
                >
                  {slot.start}
                </button>
              ))}
            </div>
          )
        }
      </FormField>
      <FormField label="Motivo del cambio" error={errors.reason_code}>
        {(control) => <Select {...control} placeholder="Elige un motivo" value={code} onChange={setCode} options={(reasons.data ?? []).map((reason) => ({ value: reason.code, label: reason.label }))} />}
      </FormField>
      {chosen?.requires_note && (
        <FormField label="Detalle" error={errors.reason_note}>
          {(control) => <Textarea {...control} rows={2} maxLength={240} value={note} onChange={(event) => setNote(event.target.value)} />}
        </FormField>
      )}
      {action.error && Object.keys(fieldErrors(action.error)).length === 0 && <Alert tone="error">{bookingMessage(action.error)}</Alert>}
      <div className="flex items-center justify-between gap-gutter-md">
        <Button variant="secondary" onClick={onBack}>
          Volver
        </Button>
        <Button type="submit" disabled={action.isPending}>
          {action.isPending ? 'Guardando…' : scope === 'following' ? 'Reprogramar la serie' : 'Reprogramar'}
        </Button>
      </div>
    </form>
  )
}
