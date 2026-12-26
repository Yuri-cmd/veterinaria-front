import { useState, type FormEvent } from 'react'
import { fieldErrors } from '../../../shared/api'
import { AlertLevelBadge, usePatientLookup, type PatientOption } from '../../../shared/patients'
import { Alert, Button, FormField, IconInput, Input, Select, Spinner, Switch } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import { bookingMessage, useProfessionals, useResources, useServices, useSlots, type BookInput } from '../api'
import { formatLong } from '../dates'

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
  const [search, setSearch] = useState('')
  const [patient, setPatient] = useState<PatientOption | null>(null)
  const [serviceId, setServiceId] = useState(NONE)
  const [staffId, setStaffId] = useState(NONE)
  const [resourceId, setResourceId] = useState(NONE)
  const [date, setDate] = useState(initialDate)
  const [time, setTime] = useState('')
  const [reason, setReason] = useState('')
  const [urgent, setUrgent] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [missing, setMissing] = useState<Record<string, string>>({})

  const lookup = usePatientLookup(search)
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
    })
  }

  return (
    <form onSubmit={submit} noValidate className="flex w-full max-w-2xl flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl">
      <header className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-md text-on-surface">Nueva cita</h2>
        <p className="font-body text-body-md text-on-surface-variant">Elige al paciente, el servicio y una hora libre.</p>
      </header>

      <FormField label="Paciente" error={errors.patient_id}>
        {(control) =>
          patient ? (
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm">
              <span className="flex flex-col">
                <span className="flex items-center gap-gutter-xs font-title text-title-md text-on-surface">
                  {patient.name} <AlertLevelBadge level={patient.alert_level} />
                </span>
                <span className="font-body text-body-md text-on-surface-variant">Tutor: {patient.primary_owner?.full_name ?? 'sin titular'}</span>
              </span>
              <Button size="sm" variant="ghost" onClick={() => setPatient(null)}>
                Cambiar
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-xs">
              <IconInput {...control} icon="search" type="search" placeholder="Busca por nombre, código o titular" value={search} onChange={(event) => setSearch(event.target.value)} />
              {search.trim().length >= 2 && (lookup.data ?? []).length === 0 && !lookup.isFetching && (
                <p className="font-body text-body-md text-on-surface-variant">No se encontró ningún paciente activo. Regístralo primero en Pacientes.</p>
              )}
              {(lookup.data ?? []).length > 0 && (
                <ul className="flex flex-col divide-y divide-outline-variant rounded-md border border-outline-variant">
                  {(lookup.data ?? []).map((option) => (
                    <li key={option.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setPatient(option)
                          setSearch('')
                        }}
                        className="flex w-full flex-col items-start px-gutter-md py-gutter-sm text-left hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <span className="font-title text-title-md text-on-surface">{option.name}</span>
                        <span className="font-body text-body-md text-on-surface-variant">
                          {option.code} · Tutor: {option.primary_owner?.full_name ?? 'sin titular'}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        }
      </FormField>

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
