import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { fieldErrors } from '../../../shared/api'
import { usePermissions, useSession } from '../../../shared/auth'
import { useActiveBranch } from '../../../shared/branch'
import { PatientAlertList, usePatientAlerts } from '../../../shared/patients'
import { Alert, Badge, Button, FormField, Input, Select, Spinner } from '../../../shared/ui'
import { admissionMessage, useAdmission, useAdmissionMutations, useCancellationReasons, useScales, type AdmissionDetail as AdmissionData, type DestinationCode } from '../api'
import { PRIORITY_TONE, SCALE_LABEL } from '../labels'
import { printTicket } from '../ticket'
import { TriageForm } from './TriageForm'

interface AdmissionDetailProps {
  id: string
  onClose: () => void
}

type Step = 'view' | 'triage' | 'destination' | 'cancel'

/** Una admisión: quién es, sus alertas, lo medido en el triaje y lo que se puede hacer con ella según su estado y tus permisos. */
export function AdmissionDetail({ id, onClose }: AdmissionDetailProps) {
  const detail = useAdmission(id)
  const [step, setStep] = useState<Step>('view')

  if (detail.isLoading) return <Spinner />
  if (detail.isError || !detail.data) return <Alert tone="error">No se pudo cargar la admisión.</Alert>

  return (
    <div className="flex w-full max-w-3xl flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl">
      <Content key={detail.data.id} admission={detail.data} step={step} onStep={setStep} onClose={onClose} />
    </div>
  )
}

interface ContentProps {
  admission: AdmissionData
  step: Step
  onStep: (step: Step) => void
  onClose: () => void
}

function Content({ admission, step, onStep, onClose }: ContentProps) {
  const { can } = usePermissions()
  const canManage = can('admission.admission.manage')
  const canTriage = can('admission.triage.perform')
  const canAttend = can('clinical.encounter.edit')
  const navigate = useNavigate()
  const alerts = usePatientAlerts(admission.patient.id)
  const { transition } = useAdmissionMutations()
  const session = useSession().data
  const activeBranch = useActiveBranch().active
  const next = (to: string) => admission.allowed_next.some((entry) => entry.value === to)
  const closed = admission.status === 'done' || admission.status === 'cancelled'
  const go = (to: 'in_triage' | 'in_care' | 'done') => transition.mutate({ id: admission.id, to, lockVersion: admission.lock_version }, { onSuccess: to === 'in_triage' ? undefined : onClose })
  const message = admissionMessage(transition.error)

  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-headline-md text-on-surface">{admission.patient.name}</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            {admission.code} · Llegó {admission.arrived_time} · Tutor: {admission.client.name ?? 'Sin titular identificado'}
          </p>
        </div>
        <div className="flex items-center gap-gutter-xs">
          <Badge tone={PRIORITY_TONE[admission.priority]}>{admission.priority_label}</Badge>
          <Badge>{admission.status_label}</Badge>
        </div>
      </header>

      <PatientAlertList alerts={alerts.data ?? []} />

      {step === 'view' && (
        <>
          <dl className="grid gap-gutter-md font-body text-body-md sm:grid-cols-2">
            {admission.visit_reason && <Row label="Motivo de la visita" value={admission.visit_reason} wide />}
            {admission.appointment && <Row label="Cita de origen" value={admission.appointment.code} />}
            {admission.staff && <Row label="Profesional previsto" value={admission.staff.name} />}
            {admission.destination_label && <Row label="Destino" value={`${admission.destination_label}${admission.destination_note ? ` · ${admission.destination_note}` : ''}`} wide />}
            {admission.status_reason && <Row label="Motivo de la cancelación" value={admission.status_reason} wide />}
          </dl>

          {canTriage && <ClinicalSummary admission={admission} />}

          {admission.priority_history.length > 1 && (
            <section aria-labelledby="priority-history" className="flex flex-col gap-gutter-xs">
              <h3 id="priority-history" className="font-title text-title-md text-on-surface">
                Historial de prioridad
              </h3>
              <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-on-surface-variant">
                {admission.priority_history.map((change) => (
                  <li key={change.at}>
                    {change.at_time} · {change.from ? `${change.from} → ${change.to}` : change.to}
                    {change.note ? ` (${change.note})` : ''}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {message && <Alert tone="error">{message}</Alert>}

          {!closed && (
            <div className="flex flex-wrap items-center justify-between gap-gutter-md border-t border-outline-variant pt-gutter-md">
              <div className="flex flex-wrap gap-gutter-sm">
                {canTriage && next('in_triage') && (
                  <Button variant="secondary" disabled={transition.isPending} onClick={() => go('in_triage')}>
                    Iniciar triaje
                  </Button>
                )}
                {canTriage && admission.status !== 'in_care' && (
                  <Button variant="secondary" onClick={() => onStep('triage')}>
                    Hoja de triaje
                  </Button>
                )}
                {canTriage && (
                  <Button variant="secondary" onClick={() => onStep('destination')}>
                    Destino
                  </Button>
                )}
                {canAttend && (admission.status === 'in_care' || next('in_care')) && (
                  <Button onClick={() => void navigate(`/historias?admision=${admission.id}`)}>Atender en consulta</Button>
                )}
                {canTriage && next('in_care') && (
                  <Button disabled={transition.isPending} onClick={() => go('in_care')}>
                    Iniciar atención
                  </Button>
                )}
                {canTriage && (admission.status === 'in_care' || (admission.status === 'waiting_care' && (admission.destination === 'hospitalization' || admission.destination === 'referral'))) && (
                  <Button disabled={transition.isPending} onClick={() => go('done')}>
                    Finalizar
                  </Button>
                )}
              </div>
              {canManage && next('cancelled') && (
                <Button variant="danger-ghost" onClick={() => onStep('cancel')}>
                  Cancelar admisión
                </Button>
              )}
            </div>
          )}
          <div className="flex justify-end gap-gutter-sm">
            <Button
              variant="secondary"
              onClick={() => printTicket(admission, { organization: session?.organization?.name ?? '', ruc: session?.organization?.ruc ?? null, branch: activeBranch?.name ?? null })}
            >
              Imprimir ticket
            </Button>
            <Button variant="secondary" onClick={onClose}>
              Cerrar
            </Button>
          </div>
        </>
      )}

      {step === 'triage' && <TriageForm admission={admission} onBack={() => onStep('view')} onDone={() => onStep('view')} />}
      {step === 'destination' && <DestinationStep admission={admission} onBack={() => onStep('view')} onDone={() => onStep('view')} />}
      {step === 'cancel' && <CancelStep admission={admission} onBack={() => onStep('view')} onDone={onClose} />}
    </>
  )
}

function Row({ label, value, wide }: { label: string; value: string | null; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="font-label text-label-md text-on-surface-variant">{label}</dt>
      <dd className="text-on-surface">{value ?? '—'}</dd>
    </div>
  )
}

/** Lo medido y observado: solo lo ve quien hace triaje. */
function ClinicalSummary({ admission }: { admission: AdmissionData }) {
  const scales = useScales()
  const vitals = admission.vitals?.[0]
  const sheet = admission.triage?.[0]
  if (!vitals && !sheet) return <p className="font-body text-body-md text-on-surface-variant">Aún sin triaje.</p>
  const label = (scale: string, value: string | null) => (value ? scales.data?.labels[scale]?.[value] : undefined) ?? value
  const flagLabel = (flag: string) => scales.data?.labels.flags?.[flag] ?? flag

  return (
    <section aria-labelledby="clinical-summary" className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant p-gutter-md">
      <h3 id="clinical-summary" className="font-title text-title-md text-on-surface">
        Triaje {sheet ? `· ${sheet.assessed_time}${sheet.assessed_by ? ` · ${sheet.assessed_by}` : ''}` : ''}
      </h3>
      {vitals && (
        <p className="font-body text-body-md text-on-surface">
          {[
            vitals.weight_kg && `Peso ${Number(vitals.weight_kg)} kg`,
            vitals.temperature_c && `Temp. ${Number(vitals.temperature_c)} °C`,
            vitals.heart_rate && `FC ${vitals.heart_rate} lpm`,
            vitals.respiratory_rate && `FR ${vitals.respiratory_rate} rpm`,
            vitals.bp_systolic && `PA ${vitals.bp_systolic}/${vitals.bp_diastolic ?? '—'} mmHg`,
            vitals.spo2 && `SpO₂ ${vitals.spo2} %`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
      {sheet && (
        <ul className="flex flex-wrap gap-gutter-xs">
          {Object.keys(SCALE_LABEL).map((scale) => {
            const value = sheet[scale as keyof typeof sheet]
            return typeof value === 'string' && value !== '' ? <li key={scale}><Badge>{`${SCALE_LABEL[scale]}: ${label(scale, value)}`}</Badge></li> : null
          })}
          {sheet.pain !== null && <li><Badge>{`Dolor: ${sheet.pain}/10`}</Badge></li>}
          {sheet.flags.map((flag) => (
            <li key={flag}>
              <Badge tone="danger">{flagLabel(flag)}</Badge>
            </li>
          ))}
        </ul>
      )}
      {sheet?.observation && <p className="font-body text-body-md text-on-surface-variant">{sheet.observation}</p>}
    </section>
  )
}

function DestinationStep({ admission, onBack, onDone }: { admission: AdmissionData; onBack: () => void; onDone: () => void }) {
  const scales = useScales()
  const { destination } = useAdmissionMutations()
  const [value, setValue] = useState<DestinationCode>(admission.destination ?? 'consult')
  const [note, setNote] = useState('')
  const errors = fieldErrors(destination.error)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    destination.mutate({ id: admission.id, destination: value, note: note.trim() || undefined }, { onSuccess: onDone })
  }

  return (
    <form onSubmit={submit} aria-label="Destino" className="flex flex-col gap-gutter-md">
      <h3 className="font-title text-title-lg text-on-surface">A dónde va el paciente</h3>
      {admissionMessage(destination.error) && <Alert tone="error">{admissionMessage(destination.error)}</Alert>}
      <FormField label="Destino" error={errors.destination}>
        {(control) => <Select {...control} value={value} onChange={(next) => setValue(next as DestinationCode)} options={scales.data?.destinations ?? []} />}
      </FormField>
      <FormField label="Nota" hint="Opcional. Queda registrado quién decide y cuándo." error={errors.note}>
        {(control) => <Input {...control} value={note} onChange={(event) => setNote(event.target.value)} />}
      </FormField>
      <div className="flex items-center justify-between gap-gutter-sm">
        <Button variant="secondary" onClick={onBack}>
          Volver
        </Button>
        <Button type="submit" disabled={destination.isPending}>
          Guardar destino
        </Button>
      </div>
    </form>
  )
}

function CancelStep({ admission, onBack, onDone }: { admission: AdmissionData; onBack: () => void; onDone: () => void }) {
  const reasons = useCancellationReasons()
  const { transition } = useAdmissionMutations()
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const reason = reasons.data?.find((option) => option.code === code)
  const ready = code !== '' && (!reason?.requires_note || note.trim().length >= 3)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!ready) return
    transition.mutate({ id: admission.id, to: 'cancelled', lockVersion: admission.lock_version, reasonCode: code, reasonNote: note.trim() || undefined }, { onSuccess: onDone })
  }

  return (
    <form onSubmit={submit} aria-label="Cancelar admisión" className="flex flex-col gap-gutter-md">
      <h3 className="font-title text-title-lg text-on-surface">Cancelar la admisión</h3>
      {admissionMessage(transition.error) && <Alert tone="error">{admissionMessage(transition.error)}</Alert>}
      <FormField label="Motivo">
        {(control) => <Select {...control} placeholder="Elige el motivo" value={code} onChange={setCode} options={(reasons.data ?? []).map((option) => ({ value: option.code, label: option.label }))} />}
      </FormField>
      {reason?.requires_note && (
        <FormField label="Detalle">
          {(control) => <Input {...control} value={note} onChange={(event) => setNote(event.target.value)} />}
        </FormField>
      )}
      <div className="flex items-center justify-between gap-gutter-sm">
        <Button variant="secondary" onClick={onBack}>
          Volver
        </Button>
        <Button type="submit" variant="danger" disabled={!ready || transition.isPending}>
          Cancelar admisión
        </Button>
      </div>
    </form>
  )
}
