import { useState, type FormEvent } from 'react'
import { fieldErrors } from '../../../shared/api'
import type { PatientOption } from '../../../shared/patients'
import { Alert, Button, FormField, Input, Select, Spinner, Switch, Textarea } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import { bookingMessage, useProfessionals, useResources, useServices, useSlots, useWaitingMutations, type WaitingEntry } from '../api'
import { formatLong, todayIso } from '../dates'
import { TIME_OF_DAY_LABEL, type TimeOfDay } from '../labels'
import { PatientPicker } from './PatientPicker'

const NONE = ''

interface AddWaitingFormProps {
  onDone: () => void
  onCancel: () => void
}

/** Agrega a un paciente a la lista de espera: qué servicio quiere y en qué fechas le sirve. */
export function AddWaitingForm({ onDone, onCancel }: AddWaitingFormProps) {
  const { add } = useWaitingMutations()
  const services = useServices().data ?? []
  const professionals = useProfessionals().data ?? []
  const [patient, setPatient] = useState<PatientOption | null>(null)
  const [serviceId, setServiceId] = useState(NONE)
  const [staffId, setStaffId] = useState(NONE)
  const [from, setFrom] = useState(todayIso())
  const [to, setTo] = useState('')
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('any')
  const [urgent, setUrgent] = useState(false)
  const [notes, setNotes] = useState('')
  const [missing, setMissing] = useState<Record<string, string>>({})
  const errors = { ...missing, ...fieldErrors(add.error) }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problems: Record<string, string> = {}
    if (!patient) problems.patient_id = 'Elige al paciente.'
    if (!serviceId) problems.service_id = 'Elige el servicio.'
    setMissing(problems)
    if (Object.keys(problems).length > 0 || !patient) return
    add.mutate(
      { patient_id: patient.id, service_id: serviceId, staff_id: staffId || undefined, preferred_from: from, preferred_to: to || undefined, time_of_day: timeOfDay, priority: urgent ? 'urgent' : 'normal', notes: notes.trim() || undefined },
      { onSuccess: onDone },
    )
  }

  return (
    <form aria-label="Agregar a la lista de espera" onSubmit={submit} noValidate className="flex flex-col gap-gutter-md">
      <PatientPicker patient={patient} onChange={setPatient} error={errors.patient_id} />
      <div className="grid gap-gutter-md sm:grid-cols-2">
        <FormField label="Servicio" error={errors.service_id}>
          {(control) => <Select {...control} placeholder="Elige el servicio" value={serviceId} onChange={setServiceId} options={services.map((item) => ({ value: item.id, label: item.name }))} />}
        </FormField>
        <FormField label="Profesional" hint="Opcional.">
          {(control) => <Select {...control} value={staffId} onChange={setStaffId} options={[{ value: NONE, label: 'Cualquiera' }, ...professionals.map((item) => ({ value: item.id, label: item.name }))]} />}
        </FormField>
        <FormField label="Le sirve desde" error={errors.preferred_from}>
          {(control) => <Input {...control} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />}
        </FormField>
        <FormField label="Hasta" hint="Opcional." error={errors.preferred_to}>
          {(control) => <Input {...control} type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} />}
        </FormField>
        <FormField label="A qué hora">
          {(control) => <Select {...control} value={timeOfDay} onChange={(value) => setTimeOfDay(value as TimeOfDay)} options={(Object.keys(TIME_OF_DAY_LABEL) as TimeOfDay[]).map((value) => ({ value, label: TIME_OF_DAY_LABEL[value] }))} />}
        </FormField>
      </div>
      <FormField label="Nota" hint="Opcional. Por ejemplo, solo puede los fines de semana.">
        {(control) => <Textarea {...control} rows={2} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} />}
      </FormField>
      <label className="flex items-center justify-between gap-gutter-md font-body text-body-md text-on-surface">
        Es urgente
        <Switch aria-label="Es urgente" checked={urgent} onChange={setUrgent} />
      </label>
      {bookingMessage(add.error) && <Alert tone="error">{bookingMessage(add.error)}</Alert>}
      <footer className="flex items-center justify-between gap-gutter-md">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={add.isPending}>
          {add.isPending ? 'Guardando…' : 'Agregar a la lista'}
        </Button>
      </footer>
    </form>
  )
}

interface BookWaitingFormProps {
  entry: WaitingEntry
  onDone: (date: string) => void
  onCancel: () => void
}

/** Convierte una solicitud de la lista de espera en cita: elige el día y una de las horas libres. */
export function BookWaitingForm({ entry, onDone, onCancel }: BookWaitingFormProps) {
  const { book } = useWaitingMutations()
  const services = useServices().data ?? []
  const professionals = useProfessionals().data ?? []
  const allResources = useResources().data ?? []
  const service = services.find((item) => item.id === entry.service.id)
  const resources = service?.resource_type ? allResources.filter((resource) => resource.type === service.resource_type) : allResources
  const [date, setDate] = useState(entry.preferred_from < todayIso() ? todayIso() : entry.preferred_from)
  const [staffId, setStaffId] = useState(entry.staff?.id ?? NONE)
  const [resourceId, setResourceId] = useState(NONE)
  const [time, setTime] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [missing, setMissing] = useState('')
  const slots = useSlots({ date, serviceId: entry.service.id, staffId, resourceId })
  const errors = fieldErrors(book.error)
  const general = bookingMessage(book.error)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!time) return setMissing('Elige una hora.')
    setMissing('')
    book.mutate(
      { id: entry.id, lockVersion: entry.lock_version, date, startTime: time, staffId: staffId || undefined, resourceId: resourceId || undefined, confirm },
      { onSuccess: (created) => onDone(created.date) },
    )
  }

  return (
    <form aria-label={`Agendar a ${entry.patient.name ?? 'paciente'}`} onSubmit={submit} noValidate className="flex flex-col gap-gutter-md">
      <p className="font-body text-body-md text-on-surface-variant">
        {entry.patient.name} · {entry.service.name}. Elige el día y una hora libre.
      </p>
      <div className="grid gap-gutter-md sm:grid-cols-2">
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
        <FormField label="Profesional" hint="Opcional." error={errors.staff_id}>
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
        <FormField label="Consultorio o recurso" hint="Opcional." error={errors.resource_id}>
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
      </div>
      <FormField label="Hora" error={missing || errors.start_time}>
        {() =>
          slots.isLoading ? (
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
      <label className="flex items-center justify-between gap-gutter-md font-body text-body-md text-on-surface">
        Confirmar la cita ahora
        <Switch aria-label="Confirmar la cita ahora" checked={confirm} onChange={setConfirm} />
      </label>
      {general && <Alert tone="error">{general}</Alert>}
      <footer className="flex items-center justify-between gap-gutter-md">
        <Button variant="secondary" onClick={onCancel}>
          Volver
        </Button>
        <Button type="submit" disabled={book.isPending}>
          {book.isPending ? 'Agendando…' : 'Agendar cita'}
        </Button>
      </footer>
    </form>
  )
}
