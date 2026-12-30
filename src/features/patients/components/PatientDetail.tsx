import { useState, type FormEvent } from 'react'
import { useSession } from '../../../shared/auth'
import { useActiveBranch } from '../../../shared/branch'
import { usePermissions } from '../../../shared/auth'
import { useCatalog } from '../../../shared/catalogs'
import { MergeHistory } from '../../../shared/merge'
import { PatientAlertList, usePatientAlerts } from '../../../shared/patients'
import { Alert, Badge, Button, FormField, Icon, Input, Select, Tabs } from '../../../shared/ui'
import { patientFieldErrors, patientMessage, usePatientMutations, type DeathType, type Patient } from '../api'
import { AlertsPanel } from './AlertsPanel'
import { BackgroundPanel } from './BackgroundPanel'
import { GuardiansPanel } from './GuardiansPanel'
import { VerificationPanel } from './VerificationPanel'
import { EmergencySummary } from './EmergencySummary'
import { printLabel } from '../label'
import { DEATH_LABEL, RELATIONSHIP_LABEL, STATUS_LABEL, nameOf } from '../labels'

interface PatientDetailProps {
  patient: Patient
  onEdit: () => void
  onMerge: () => void
  /** Abre una consulta de este paciente. Solo se ofrece cuando la página lo permite (y la persona puede atender). */
  onConsult?: () => void
  onHistory?: () => void
  onDocuments?: () => void
  onVaccines?: () => void
  onFollowUp?: () => void
  onClose: () => void
}

const dateTime = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'America/Lima' })

function WeightPanel({ patient, canEdit }: { patient: Patient; canEdit: boolean }) {
  const { addWeight } = usePatientMutations()
  const [adding, setAdding] = useState(false)
  const [value, setValue] = useState('')
  const [note, setNote] = useState('')
  const errors = patientFieldErrors(addWeight.error)
  const message = patientMessage(addWeight.error)
  const number = Number(value.replace(',', '.'))
  const valid = Number.isFinite(number) && number > 0
  const close = () => {
    setAdding(false)
    setValue('')
    setNote('')
    addWeight.reset()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || addWeight.isPending) return
    addWeight.mutate({ id: patient.id, weightKg: number, note: note.trim() === '' ? null : note.trim() }, { onSuccess: close })
  }
  const canAdd = canEdit && patient.status !== 'deceased'

  return (
    <section aria-labelledby="patient-weights" className="flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between gap-gutter-sm">
        <h4 id="patient-weights" className="font-title text-title-md text-on-surface">Peso</h4>
        {canAdd && !adding && (
          <Button variant="secondary" size="sm" onClick={() => setAdding(true)}>
            <Icon name="add" className="text-[18px]" />
            Agregar peso
          </Button>
        )}
      </div>
      {adding && (
        <form onSubmit={submit} aria-label="Registrar peso" className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-low p-gutter-md">
          {message && <Alert tone="error">{message}</Alert>}
          <div className="grid items-start gap-gutter-sm sm:grid-cols-[9rem_1fr]">
            <FormField label="Peso (kg)" error={errors.weight_kg}>
              {(controlProps) => <Input {...controlProps} inputMode="decimal" autoFocus value={value} onChange={(event) => setValue(event.target.value)} />}
            </FormField>
            <FormField label="Nota" hint="Opcional. Por ejemplo: «en ayunas»." error={errors.note}>
              {(controlProps) => <Input {...controlProps} value={note} onChange={(event) => setNote(event.target.value)} />}
            </FormField>
          </div>
          <div className="flex items-center justify-between gap-gutter-sm">
            <Button variant="secondary" size="sm" onClick={close}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={!valid || addWeight.isPending}>
              Guardar peso
            </Button>
          </div>
        </form>
      )}
      {patient.weights.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Sin pesajes registrados.</p>
      ) : (
        <ul className="flex flex-col gap-gutter-xs font-body text-body-md">
          {patient.weights.slice(0, 5).map((weight, index) => (
            <li key={weight.id} className={index === 0 ? 'text-on-surface' : 'text-on-surface-variant'}>
              <strong className="tabular-nums">{Number(weight.weight_kg).toLocaleString('es-PE', { maximumFractionDigits: 3 })} kg</strong> · {dateTime.format(new Date(weight.measured_at))}
              {weight.note ? ` · ${weight.note}` : ''}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function DeathPanel({ patient, canEdit, canReverse }: { patient: Patient; canEdit: boolean; canReverse: boolean }) {
  const { registerDeath, reverseDeath } = usePatientMutations()
  const [open, setOpen] = useState(false)
  const [when, setWhen] = useState('')
  const [kind, setKind] = useState<DeathType>('natural')
  const [cause, setCause] = useState('')
  const [place, setPlace] = useState('')
  const [reversing, setReversing] = useState(false)
  const [reason, setReason] = useState('')
  const errors = { ...patientFieldErrors(registerDeath.error), ...patientFieldErrors(reverseDeath.error) }
  const message = patientMessage(registerDeath.error) ?? patientMessage(reverseDeath.error)

  if (patient.death) {
    return (
      <section aria-labelledby="patient-death" className="flex flex-col gap-gutter-sm rounded border border-outline-variant bg-surface-container-low p-gutter-md">
        <h4 id="patient-death" className="font-title text-title-md text-on-surface">Fallecimiento</h4>
        <p className="font-body text-body-md text-on-surface-variant">
          {dateTime.format(new Date(patient.death.deceased_at))} · {DEATH_LABEL[patient.death.type]}
          {patient.death.cause ? ` · ${patient.death.cause}` : ''}
          {patient.death.place ? ` · ${patient.death.place}` : ''}
        </p>
        <p className="font-body text-body-md text-on-surface-variant">Su expediente se conserva. No recibe citas, recetas ni recordatorios.</p>
        {message && <Alert tone="error">{message}</Alert>}
        {canReverse &&
          (reversing ? (
            <form
              aria-label="Revertir fallecimiento"
              className="flex flex-col gap-gutter-sm"
              onSubmit={(event: FormEvent) => {
                event.preventDefault()
                if (reason.trim().length >= 10) reverseDeath.mutate({ id: patient.id, lockVersion: patient.lock_version, reason: reason.trim() }, { onSuccess: () => setReversing(false) })
              }}
            >
              <FormField label="¿Por qué se revierte?" error={errors.reason} hint="Solo para corregir un error de registro. Queda en la bitácora.">
                {(controlProps) => <Input {...controlProps} value={reason} onChange={(event) => setReason(event.target.value)} />}
              </FormField>
              <div className="flex flex-wrap justify-end gap-gutter-sm">
                <Button variant="secondary" onClick={() => setReversing(false)}>Cancelar</Button>
                <Button type="submit" disabled={reason.trim().length < 10 || reverseDeath.isPending}>Revertir fallecimiento</Button>
              </div>
            </form>
          ) : (
            <div>
              <Button variant="secondary" size="sm" onClick={() => setReversing(true)}>Revertir fallecimiento</Button>
            </div>
          ))}
      </section>
    )
  }

  if (!canEdit) return null
  if (!open) {
    return (
      <div>
        <Button variant="danger-ghost" size="sm" onClick={() => setOpen(true)}>Registrar fallecimiento</Button>
      </div>
    )
  }

  return (
    <form
      aria-label="Registrar fallecimiento"
      className="flex flex-col gap-gutter-md rounded border border-error p-gutter-md"
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        if (when === '' || registerDeath.isPending) return
        registerDeath.mutate(
          { id: patient.id, lockVersion: patient.lock_version, deceased_at: new Date(when).toISOString(), death_type: kind, death_cause: cause.trim() === '' ? null : cause.trim(), death_place: place.trim() === '' ? null : place.trim() },
          { onSuccess: () => setOpen(false) },
        )
      }}
    >
      <h4 className="font-title text-title-md text-on-surface">Registrar fallecimiento</h4>
      <p className="font-body text-body-md text-on-surface-variant">Se conserva el expediente y se bloquean nuevas citas y recetas. Solo la dirección médica puede revertirlo.</p>
      {message && <Alert tone="error">{message}</Alert>}
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        <FormField label="Fecha y hora" error={errors.deceased_at}>
          {(controlProps) => <Input {...controlProps} type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} />}
        </FormField>
        <FormField label="¿Cómo ocurrió?" error={errors.death_type}>
          {(controlProps) => <Select {...controlProps} value={kind} onChange={(value) => setKind(value as DeathType)} options={(Object.keys(DEATH_LABEL) as DeathType[]).map((value) => ({ value, label: DEATH_LABEL[value] }))} />}
        </FormField>
        <FormField label="Causa (opcional)" error={errors.death_cause}>
          {(controlProps) => <Input {...controlProps} value={cause} onChange={(event) => setCause(event.target.value)} />}
        </FormField>
        <FormField label="Lugar (opcional)" error={errors.death_place}>
          {(controlProps) => <Input {...controlProps} value={place} onChange={(event) => setPlace(event.target.value)} />}
        </FormField>
      </div>
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
        <Button type="submit" variant="danger" disabled={when === '' || registerDeath.isPending}>Confirmar fallecimiento</Button>
      </div>
    </form>
  )
}

/** Ficha del paciente: datos, titulares con sus permisos, peso y fallecimiento; con permiso, una pestaña de antecedentes y alergias. */
export function PatientDetail({ patient, onEdit, onMerge, onConsult, onHistory, onDocuments, onVaccines, onFollowUp, onClose }: PatientDetailProps) {
  const { can } = usePermissions()
  const merged = patient.status === 'merged'
  const canEdit = can('patients.patient.update') && !merged
  const canMerge = can('patients.patient.merge')
  const species = useCatalog('species').data ?? []
  const breeds = useCatalog('breed', patient.species).data ?? []
  const sexes = useCatalog('sex').data ?? []
  const deceased = patient.status === 'deceased'
  const canBackground = can('patients.background.view')
  const [tab, setTab] = useState<'summary' | 'emergency' | 'alerts' | 'guardians' | 'background'>('summary')
  const session = useSession().data
  const activeBranch = useActiveBranch().active
  const printLabelNow = () =>
    void printLabel(
      { id: patient.id, code: patient.code, name: patient.name, description: [nameOf(species, patient.species), patient.breed ? nameOf(breeds, patient.breed) : null].filter(Boolean).join(' · ') },
      { organization: session?.organization?.name ?? '', branch: activeBranch?.name ?? null, origin: window.location.origin },
    )
  const alerts = usePatientAlerts(patient.id)

  return (
    <section aria-label={`Detalle de ${patient.name}`} className="flex flex-col gap-gutter-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-title text-title-lg text-on-surface">{patient.name}</h3>
          <p className="font-body text-body-md text-on-surface-variant">
            {patient.code} · {nameOf(species, patient.species)}
            {patient.breed ? ` · ${nameOf(breeds, patient.breed)}` : ''}
            {patient.sex ? ` · ${nameOf(sexes, patient.sex)}` : ''}
            {patient.age ? ` · ${patient.age}` : ''}
          </p>
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <Badge tone={deceased ? 'danger' : patient.status === 'active' ? 'success' : 'neutral'}>{STATUS_LABEL[patient.status]}</Badge>
            {patient.is_provisional && <Badge tone="warning">Provisional</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-gutter-sm">
          {!merged && (
            <Button variant="secondary" onClick={printLabelNow}>
              Imprimir etiqueta
            </Button>
          )}
          {onHistory && can('clinical.encounter.view') && <Button variant="secondary" onClick={onHistory}>Ver historia clínica</Button>}
          {onDocuments && can('documents.document.create') && !merged && <Button variant="secondary" onClick={onDocuments}>Documentos</Button>}
          {onVaccines && can('preventive.record.view') && !merged && <Button variant="secondary" onClick={onVaccines}>Vacunas</Button>}
          {onFollowUp && can('followup.record.view') && !merged && <Button variant="secondary" onClick={onFollowUp}>Seguimiento</Button>}
          {onConsult && can('clinical.encounter.edit') && patient.status === 'active' && <Button onClick={onConsult}>Iniciar consulta</Button>}
          {canMerge && !merged && !deceased && (
            <Button variant="secondary" onClick={onMerge}>
              {patient.is_provisional ? 'Fusionar con su expediente' : 'Fusionar con otro paciente'}
            </Button>
          )}
          {canEdit && !deceased && (
            <Button variant="secondary" onClick={onEdit}>
              Editar
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cerrar detalle
          </Button>
        </div>
      </header>

      {merged && <Alert tone="info">Este paciente se fusionó con otro expediente: su historial ya está allí. Si fue un error, se puede deshacer desde el historial de fusiones.</Alert>}
      {patient.is_provisional && !merged && <Alert tone="info">Paciente de emergencia sin titular conocido. Cuando llegue su dueño, fusiónalo con su expediente para unir el historial.</Alert>}

      <Tabs
        label="Secciones de la ficha"
        variant="pill"
        value={tab}
        onChange={(value) => setTab(value as 'summary' | 'emergency' | 'alerts' | 'guardians' | 'background')}
        items={[
          { value: 'summary', label: 'Resumen' },
          ...(merged ? [] : [{ value: 'emergency', label: 'Emergencia' }]),
          { value: 'alerts', label: alerts.data && alerts.data.length > 0 ? `Alertas (${alerts.data.length})` : 'Alertas' },
          ...(merged ? [] : [{ value: 'guardians', label: 'Responsables' }]),
          ...(canBackground ? [{ value: 'background', label: 'Antecedentes y alergias' }] : []),
        ]}
      />

      {tab === 'emergency' && !merged ? (
        <EmergencySummary patient={patient} />
      ) : tab === 'alerts' ? (
        <AlertsPanel patient={patient} />
      ) : tab === 'guardians' && !merged ? (
        <div className="flex flex-col gap-gutter-xl">
          <GuardiansPanel patient={patient} />
          <VerificationPanel patient={patient} />
        </div>
      ) : tab === 'background' && canBackground ? (
        <BackgroundPanel patient={patient} />
      ) : (
        <>
          <PatientAlertList alerts={alerts.data ?? []} />
      <div className="grid gap-gutter-lg sm:grid-cols-2">
        <section aria-labelledby="patient-owners" className="flex flex-col gap-gutter-xs">
          <h4 id="patient-owners" className="font-title text-title-md text-on-surface">Titulares</h4>
          <ul className="flex flex-col gap-gutter-sm font-body text-body-md">
            {patient.owners.map((owner) => (
              <li key={owner.client_id} className="flex flex-col">
                <span className="text-on-surface">{owner.full_name} <span className="text-on-surface-variant">({owner.is_primary ? 'Titular principal' : RELATIONSHIP_LABEL[owner.relationship]})</span></span>
                {!owner.is_primary && (
                  <span className="font-label text-label-md text-on-surface-variant">
                    {[owner.can_pick_up && 'recoge', owner.can_receive_info && 'recibe información', owner.can_receive_results && 'recibe resultados', owner.can_authorize_procedures && 'autoriza procedimientos'].filter(Boolean).join(', ') || 'sin permisos'}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="patient-identity" className="flex flex-col gap-gutter-xs">
          <h4 id="patient-identity" className="font-title text-title-md text-on-surface">Identificación</h4>
          <p className="font-body text-body-md text-on-surface-variant">Microchip: {patient.microchip ?? '—'}</p>
          <p className="font-body text-body-md text-on-surface-variant">Tatuaje: {patient.tattoo ?? '—'}</p>
          {patient.color && <p className="font-body text-body-md text-on-surface-variant">Color o señas: {patient.color}</p>}
          {patient.notes && <p className="font-body text-body-md text-on-surface-variant">{patient.notes}</p>}
        </section>
      </div>

      <WeightPanel patient={patient} canEdit={canEdit} />
      <DeathPanel patient={patient} canEdit={canEdit} canReverse={can('patients.patient.reverse_death')} />
      <MergeHistory entity="patient" recordId={patient.id} canUndo={canMerge} />
        </>
      )}
    </section>
  )
}
