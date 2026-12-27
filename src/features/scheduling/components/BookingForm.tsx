import { useState, type FormEvent } from 'react'
import { fieldErrors } from '../../../shared/api'
import type { PatientOption } from '../../../shared/patients'
import { Alert, Button, FormField, Input, Select, Spinner, Switch } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import { bookingMessage, useProfessionals, useResources, useServices, useSlots, type BookInput } from '../api'
import { formatDayMonth, formatLong, occurrences, type Frequency } from '../dates'
import { FREQUENCY_LABEL } from '../labels'
import { PatientPicker } from './PatientPicker'

interface BookingFormProps {
  date: string
  pending: boolean
  error: unknown
  onCancel: () => void
  onSubmit: (input: BookInput) => void
}

const NONE = ''

/** Agenda una cita: paciente, servicio, quién la atiende, día y una de las horas libres. Las horas ocupadas ni se ofrecen. */
export function BookingForm({ date: initialDate, pending, error, onCancel, onSubmit }: BookingFormProps) {
  const [patient, setPatient] = useState<PatientOption | null>(null)
  const [serviceId, setServiceId] = useState(NONE)
  const [staffId, setStaffId] = useState(NONE)
  const [resourceId, setResourceId] = useState(NONE)
  const [date, setDate] = useState(initialDate)
  const [time, setTime] = useState('')
  const [reason, setReason] = useState('')
  const [urgent, setUrgent] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [repeat, setRepeat] = useState<Frequency | typeof NONE>(NONE)
  const [count, setCount] = useState('4')
  const [missing, setMissing] = useState<Record<string, string>>({})

  const services = useServices().data ?? []
  const professionals = useProfessionals().data ?? []
  const allResources = useResources().data ?? []
  const service = services.find((item) => item.id === serviceId)
  // Un servicio que pide un tipo de recurso (cirugía → quirófano) solo ofrece recursos de ese tipo.
  const resources = service?.resource_type ? allResources.filter((resource) => resource.type === service.resource_type) : allResources
  const slots = useSlots({ date, serviceId, staffId, resourceId })
  const serverErrors = fieldErrors(error)
  const errors = { ...missing, ...serverErrors }
  const general = bookingMessage(error)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problems: Record<string, string> = {}
    if (!patient) problems.patient_id = 'Elige al paciente.'
    if (!serviceId) problems.service_id = 'Elige el servicio.'
    if (!time) problems.start_time = 'Elige una hora.'
    if (repeat && !(Number(count) >= 2 && Number(count) <= 12)) problems['recurrence.count'] = 'Elige entre 2 y 12 citas.'
    setMissing(problems)
    if (Object.keys(problems).length > 0 || !patient) return
    onSubmit({
      patient_id: patient.id,
      service_id: serviceId,
      staff_id: staffId || undefined,
      resource_id: resourceId || undefined,
      date,
      start_time: time,
      visit_reason: reason.trim() || undefined,
      priority: urgent ? 'urgent' : 'normal',
      confirm,
      recurrence: repeat ? { frequency: repeat, count: Number(count) } : undefined,
    })
  }

  return (
    <form onSubmit={submit} noValidate className="flex w-full max-w-2xl flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl">
      <header className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-md text-on-surface">Nueva cita</h2>
        <p className="font-body text-body-md text-on-surface-variant">Elige al paciente, el servicio y una hora libre.</p>
      </header>

      <PatientPicker patient={patient} onChange={setPatient} error={errors.patient_id} />

      <div className="grid gap-gutter-md sm:grid-cols-2">
        <FormField label="Servicio" error={errors.service_id}>
          {(control) => (
            <Select
              {...control}
              placeholder="Elige el servicio"
              value={serviceId}
              onChange={(value) => {
                setServiceId(value)
                setResourceId(NONE)
                setTime('')
              }}
              options={services.map((item) => ({ value: item.id, label: `${item.name} (${item.duration_minutes} min)` }))}
            />
          )}
        </FormField>
        <FormField label="Profesional" hint="Opcional.">
          {(control) => (
            <Select
              {...control}
              value={staffId}
              onChange={(value) => {
                setStaffId(value)
                setTime('')
              }}
              options={[{ value: NONE, label: 'Sin asignar' }, ...professionals.map((item) => ({ value: item.id, label: item.name }))]}
            />
          )}
        </FormField>
        <FormField label="Consultorio o recurso" hint={service?.resource_type_label ? `Este servicio usa: ${service.resource_type_label}.` : 'Opcional.'} error={errors.resource_id}>
          {(control) => (
            <Select
              {...control}
              value={resourceId}
              onChange={(value) => {
                setResourceId(value)
                setTime('')
              }}
              options={[{ value: NONE, label: 'Sin asignar' }, ...resources.map((item) => ({ value: item.id, label: item.name }))]}
            />
          )}
        </FormField>
        <FormField label="Día" error={errors.date}>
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
      </div>

      <FormField label="Hora" error={errors.start_time}>
        {() =>
          !serviceId ? (
            <p className="font-body text-body-md text-on-surface-variant">Elige primero el servicio para ver las horas libres.</p>
          ) : slots.isLoading ? (
            <Spinner />
          ) : slots.data?.holiday ? (
            <p className="font-body text-body-md text-on-surface-variant">La sede no atiende ese día ({slots.data.holiday}).</p>
          ) : (slots.data?.slots ?? []).length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">No quedan horas libres el {formatLong(date).toLowerCase()}. Prueba con otro día.</p>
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

      <div className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant p-gutter-md">
        <div className="grid gap-gutter-md sm:grid-cols-2">
          <FormField label="Repetir" hint="Para controles periódicos.">
            {(control) => (
              <Select
                {...control}
                value={repeat}
                onChange={(value) => setRepeat(value as Frequency | typeof NONE)}
                options={[{ value: NONE, label: 'No se repite' }, ...(Object.keys(FREQUENCY_LABEL) as Frequency[]).map((value) => ({ value, label: FREQUENCY_LABEL[value] }))]}
              />
            )}
          </FormField>
          {repeat && (
            <FormField label="Cuántas citas en total" error={errors['recurrence.count']}>
              {(control) => <Input {...control} type="number" min={2} max={12} value={count} onChange={(event) => setCount(event.target.value)} />}
            </FormField>
          )}
        </div>
        {repeat && Number(count) >= 2 && Number(count) <= 12 && (
          <p className="font-body text-body-md text-on-surface-variant">
            Se agendarán {count} citas a la misma hora: {occurrences(date, repeat, Number(count)).map(formatDayMonth).join(', ')}. Si alguna fecha no se puede agendar, se salta y te avisamos.
          </p>
        )}
      </div>

      <FormField label="Motivo de la visita" hint="Lo que cuenta el tutor, no un diagnóstico.">
        {(control) => <Input {...control} maxLength={500} placeholder="Ej.: Control anual, cojea de la pata derecha" value={reason} onChange={(event) => setReason(event.target.value)} />}
      </FormField>

      <div className="flex flex-col gap-gutter-sm">
        <label className="flex items-center justify-between gap-gutter-md font-body text-body-md text-on-surface">
          Es urgente
          <Switch aria-label="Es urgente" checked={urgent} onChange={setUrgent} />
        </label>
        <label className="flex items-center justify-between gap-gutter-md font-body text-body-md text-on-surface">
          Confirmar la cita ahora
          <Switch aria-label="Confirmar la cita ahora" checked={confirm} onChange={setConfirm} />
        </label>
      </div>

      {general && <Alert tone="error">{general}</Alert>}

      <footer className="flex items-center justify-between gap-gutter-md">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Agendar cita'}
        </Button>
      </footer>
    </form>
  )
}
