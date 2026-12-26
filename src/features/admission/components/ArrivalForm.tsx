import { useState, type FormEvent } from 'react'
import { fieldErrors } from '../../../shared/api'
import { usePermissions } from '../../../shared/auth'
import { useCatalog } from '../../../shared/catalogs'
import { AlertLevelBadge, usePatientLookup, type PatientOption } from '../../../shared/patients'
import { Alert, Button, FormField, IconInput, Input, SegmentedControl, Select, Spinner, Textarea } from '../../../shared/ui'
import { admissionMessage, useAdmissionMutations, useProvisionalPatient, useReceivableAppointments, type AdmissionPriority } from '../api'

interface ArrivalFormProps {
  onDone: () => void
  onCancel: () => void
}

type Mode = 'appointment' | 'walk_in' | 'emergency'

const PRIORITIES: { value: AdmissionPriority; label: string }[] = [
  { value: 'priority', label: 'Prioritario' },
  { value: 'urgent', label: 'Urgente' },
  { value: 'emergency', label: 'Emergencia' },
]

/** Registra la llegada: con la cita de hoy (un clic) o sin cita buscando al paciente. */
export function ArrivalForm({ onDone, onCancel }: ArrivalFormProps) {
  const permissions = usePermissions()
  const canSeeAgenda = permissions.can('scheduling.appointment.view')
  const canEmergency = permissions.can('patients.patient.create')
  const [mode, setMode] = useState<Mode>(canSeeAgenda ? 'appointment' : 'walk_in')
  const { arrive } = useAdmissionMutations()
  const receivable = useReceivableAppointments(canSeeAgenda)
  const [search, setSearch] = useState('')
  const [patient, setPatient] = useState<PatientOption | null>(null)
  const [priority, setPriority] = useState<AdmissionPriority>('priority')
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState('')
  const lookup = usePatientLookup(search)
  const provisional = useProvisionalPatient()
  const species = useCatalog('species').data ?? []
  const [speciesCode, setSpeciesCode] = useState('')
  const [signs, setSigns] = useState('')
  const [description, setDescription] = useState('')
  const errors = { ...fieldErrors(provisional.error), ...fieldErrors(arrive.error) }
  const general = admissionMessage(arrive.error) ?? admissionMessage(provisional.error)
  const modes = [
    ...(canSeeAgenda ? [{ value: 'appointment', label: 'Con cita de hoy' }] : []),
    { value: 'walk_in', label: 'Sin cita' },
    ...(canEmergency ? [{ value: 'emergency', label: 'Emergencia sin dueño' }] : []),
  ]

  const submitEmergency = (event: FormEvent) => {
    event.preventDefault()
    if (!speciesCode) {
      setMissing('Elige la especie.')
      return
    }
    setMissing('')
    provisional.mutate(
      { species: speciesCode, color: signs.trim() || undefined, notes: description.trim() || undefined },
      { onSuccess: (created) => arrive.mutate({ patient_id: created.id, priority: 'emergency', visit_reason: reason.trim() || undefined }, { onSuccess: onDone }) },
    )
  }

  const submitWalkIn = (event: FormEvent) => {
    event.preventDefault()
    if (!patient) {
      setMissing('Elige al paciente.')
      return
    }
    setMissing('')
    arrive.mutate({ patient_id: patient.id, priority, visit_reason: reason.trim() || undefined }, { onSuccess: onDone })
  }

  return (
    <div className="flex w-full max-w-2xl flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl">
      <header className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-md text-on-surface">Registrar llegada</h2>
        <p className="font-body text-body-md text-on-surface-variant">El paciente entra a la cola de espera de esta sede.</p>
      </header>

      {modes.length > 1 && (
        <SegmentedControl
          label="Tipo de llegada"
          value={mode}
          onChange={(value) => {
            arrive.reset()
            provisional.reset()
            setMode(value as Mode)
          }}
          options={modes}
        />
      )}

      {general && <Alert tone="error">{general}</Alert>}
      {errors.appointment_id && <Alert tone="error">{errors.appointment_id}</Alert>}

      {mode === 'appointment' ? (
        <div className="flex flex-col gap-gutter-sm">
          {receivable.isLoading && <Spinner />}
          {receivable.data?.length === 0 && <p className="font-body text-body-md text-on-surface-variant">No hay citas de hoy por recibir. Si el paciente no tiene cita, usa «Sin cita».</p>}
          <ul className="flex flex-col divide-y divide-outline-variant rounded-md border border-outline-variant empty:hidden">
            {(receivable.data ?? []).map((appointment) => (
              <li key={appointment.id} className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm">
                <span className="flex flex-col">
                  <span className="font-title text-title-md text-on-surface">
                    {appointment.start_time} · {appointment.patient.name}
                  </span>
                  <span className="font-body text-body-md text-on-surface-variant">
                    {appointment.service.name} · Tutor: {appointment.client.name}
                  </span>
                </span>
                <Button size="sm" disabled={arrive.isPending} aria-label={`Recibir a ${appointment.patient.name ?? 'paciente'}`} onClick={() => arrive.mutate({ appointment_id: appointment.id }, { onSuccess: onDone })}>
                  Recibir
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={onCancel}>
              Cerrar
            </Button>
          </div>
        </div>
      ) : mode === 'emergency' ? (
        <form onSubmit={submitEmergency} noValidate className="flex flex-col gap-gutter-md">
          <Alert tone="info">Llegó un animal sin dueño conocido. Se registra con lo que se ve y, cuando aparezca su tutor, se fusiona con su expediente.</Alert>
          <FormField label="Especie" error={missing || errors.species}>
            {(control) => <Select {...control} value={speciesCode} onChange={setSpeciesCode} placeholder="Elige la especie" options={species.map((option) => ({ value: option.code, label: option.name }))} />}
          </FormField>
          <FormField label="Color o señas" hint="Opcional. Por ejemplo: «marrón con collar rojo»." error={errors.color}>
            {(control) => <Input {...control} value={signs} onChange={(event) => setSigns(event.target.value)} />}
          </FormField>
          <FormField label="Qué se sabe" hint="Opcional. Dónde y cómo llegó." error={errors.notes}>
            {(control) => <Textarea {...control} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />}
          </FormField>
          <FormField label="Motivo de la visita" hint="Opcional." error={errors.visit_reason}>
            {(control) => <Textarea {...control} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />}
          </FormField>
          <div className="flex items-center justify-between gap-gutter-sm">
            <Button variant="secondary" onClick={onCancel}>
              Cancelar
            </Button>
            <Button type="submit" disabled={provisional.isPending || arrive.isPending}>
              Registrar emergencia
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={submitWalkIn} noValidate className="flex flex-col gap-gutter-md">
          <FormField label="Paciente" error={missing || errors.patient_id}>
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
                  <ul className="flex flex-col divide-y divide-outline-variant rounded-md border border-outline-variant empty:hidden">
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
                </div>
              )
            }
          </FormField>
          <FormField label="Urgencia" error={errors.priority}>
            {(control) => <Select {...control} value={priority} onChange={(value) => setPriority(value as AdmissionPriority)} options={PRIORITIES} />}
          </FormField>
          <FormField label="Motivo de la visita" hint="Opcional." error={errors.visit_reason}>
            {(control) => <Textarea {...control} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />}
          </FormField>
          <div className="flex items-center justify-between gap-gutter-sm">
            <Button variant="secondary" onClick={onCancel}>
              Cancelar
            </Button>
            <Button type="submit" disabled={arrive.isPending}>
              Registrar llegada
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
