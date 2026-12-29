import { useState, type FormEvent, type ReactNode } from 'react'
import { formMessage } from '../../../shared/api'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, FormField, Icon, Input, Modal, Select, Textarea } from '../../../shared/ui'
import { usePrescriptions } from '../prescriptionsApi'
import { usePlanMutations, useTreatmentPlans, type PlanEvent, type TreatmentPlan } from '../plansApi'

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())
const day = (value: string) => value.split('-').reverse().join('/')

const ADHERENCE = { good: 'Cumple bien', partial: 'Cumple a medias', poor: 'No cumple' }

/** Cómo se llama el botón que lleva a cada estado, según de dónde se viene. */
function actionLabel(plan: TreatmentPlan, next: TreatmentPlan['status']): string {
  if (next === 'in_progress') return plan.status === 'suspended' ? 'Reanudar' : 'Empezar'
  return next === 'finished' ? 'Finalizar' : next === 'suspended' ? 'Suspender' : 'Cancelar plan'
}

const needsReason = (status: TreatmentPlan['status']) => status === 'suspended' || status === 'cancelled'

const tone = (status: TreatmentPlan['status']) => (status === 'in_progress' ? 'success' : status === 'suspended' ? 'warning' : 'neutral')

function DialogForm({ title, error, valid, pending, onSubmit, onCancel, children }: {
  title: string
  error: unknown
  valid: boolean
  pending: boolean
  onSubmit: () => void
  onCancel: () => void
  children: ReactNode
}) {
  const message = formMessage(error)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (valid && !pending) onSubmit()
  }

  return (
    <form aria-label={title} onSubmit={submit} className="flex w-[min(94vw,36rem)] flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">{title}</h2>
      {message && <Alert tone="error">{message}</Alert>}
      {children}
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cerrar
        </Button>
        <Button type="submit" disabled={!valid || pending}>
          Guardar
        </Button>
      </div>
    </form>
  )
}

function PlanForm({ patientId, encounterId, plan, onClose }: { patientId: string; encounterId: string | null; plan: TreatmentPlan | null; onClose: () => void }) {
  const { create, update } = usePlanMutations()
  const [title, setTitle] = useState(plan?.title ?? '')
  const [instructions, setInstructions] = useState(plan?.instructions ?? '')
  const [starts, setStarts] = useState(plan?.starts_on ?? today())
  const [ends, setEnds] = useState(plan?.ends_on ?? '')
  const [control, setControl] = useState(plan?.next_control_on ?? '')
  const [prescription, setPrescription] = useState(plan?.prescription_id ?? '')
  const prescriptions = usePrescriptions(patientId, null).data ?? []
  const mutation = plan === null ? create : update
  // Las emitidas, más la que ya estaba enlazada aunque después se haya anulado o reemplazado.
  const linkable = prescriptions.filter((row) => row.status === 'issued' || row.id === plan?.prescription_id)

  const submit = () => {
    const input = { title: title.trim(), instructions: instructions.trim() || null, starts_on: starts, ends_on: ends || null, next_control_on: control || null, prescription_id: prescription || null }
    if (plan === null) create.mutate({ patient_id: patientId, encounter_id: encounterId, ...input }, { onSuccess: onClose })
    else update.mutate({ id: plan.id, lock_version: plan.lock_version, ...input }, { onSuccess: onClose })
  }

  return (
    <DialogForm title={plan === null ? 'Nuevo plan de tratamiento' : 'Editar plan'} error={mutation.error} valid={title.trim().length >= 3 && starts !== ''} pending={mutation.isPending} onSubmit={submit} onCancel={onClose}>
      <FormField label="Nombre del plan" hint="Por ejemplo: recuperación de la pata, control de peso.">
        {(controlProps) => <Input {...controlProps} maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />}
      </FormField>
      {linkable.length > 0 && (
        <FormField label="Receta del plan" hint="Opcional.">
          {(controlProps) => (
            <Select
              {...controlProps}
              value={prescription}
              onChange={setPrescription}
              options={[
                { value: '', label: 'Ninguna' },
                ...linkable.map((row) => ({ value: row.id, label: [row.code, row.items.map((item) => item.medication?.name).filter(Boolean).join(', ')].filter(Boolean).join(' · ') })),
              ]}
            />
          )}
        </FormField>
      )}
      <FormField label="Indicaciones" hint="Opcional. Cuidados, dieta, reposo, terapias.">
        {(controlProps) => <Textarea {...controlProps} rows={4} maxLength={2000} value={instructions} onChange={(event) => setInstructions(event.target.value)} />}
      </FormField>
      <div className="grid gap-gutter-sm sm:grid-cols-3">
        <FormField label="Empieza">{(controlProps) => <Input {...controlProps} type="date" value={starts} onChange={(event) => setStarts(event.target.value)} />}</FormField>
        <FormField label="Termina (opcional)">{(controlProps) => <Input {...controlProps} type="date" min={starts} value={ends} onChange={(event) => setEnds(event.target.value)} />}</FormField>
        <FormField label="Control (opcional)">{(controlProps) => <Input {...controlProps} type="date" min={starts} value={control} onChange={(event) => setControl(event.target.value)} />}</FormField>
      </div>
    </DialogForm>
  )
}

function FollowUpForm({ plan, onClose }: { plan: TreatmentPlan; onClose: () => void }) {
  const { followUp } = usePlanMutations()
  const [adherence, setAdherence] = useState('')
  const [note, setNote] = useState('')

  return (
    <DialogForm
      title="Anotar seguimiento"
      error={followUp.error}
      valid={note.trim().length >= 5}
      pending={followUp.isPending}
      onCancel={onClose}
      onSubmit={() => followUp.mutate({ id: plan.id, adherence: adherence || null, note: note.trim() }, { onSuccess: onClose })}
    >
      <FormField label="¿Están cumpliendo el tratamiento?">
        {(controlProps) => (
          <Select {...controlProps} value={adherence} onChange={setAdherence} options={[{ value: '', label: 'No se preguntó' }, ...Object.entries(ADHERENCE).map(([value, label]) => ({ value, label }))]} />
        )}
      </FormField>
      <FormField label="Cómo va">{(controlProps) => <Textarea {...controlProps} rows={3} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />}</FormField>
    </DialogForm>
  )
}

function StatusForm({ plan, next, onClose }: { plan: TreatmentPlan; next: TreatmentPlan['status']; onClose: () => void }) {
  const { status } = usePlanMutations()
  const [reason, setReason] = useState('')

  return (
    <DialogForm
      title={actionLabel(plan, next)}
      error={status.error}
      valid={reason.trim().length >= 5}
      pending={status.isPending}
      onCancel={onClose}
      onSubmit={() => status.mutate({ id: plan.id, status: next, reason: reason.trim(), lock_version: plan.lock_version }, { onSuccess: onClose })}
    >
      <FormField label="Motivo">{(controlProps) => <Input {...controlProps} maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} />}</FormField>
    </DialogForm>
  )
}

function eventText(event: PlanEvent): string {
  if (event.kind === 'created') return `Plan creado (${event.status_label?.toLowerCase()})`
  if (event.kind === 'modified') return 'Plan modificado'
  if (event.kind === 'status') return `${event.status_label}${event.note ? `: ${event.note}` : ''}`
  return [event.adherence ? ADHERENCE[event.adherence] : null, event.note].filter(Boolean).join(': ')
}

type Dialog = { kind: 'edit'; plan: TreatmentPlan | null } | { kind: 'follow'; plan: TreatmentPlan } | { kind: 'status'; plan: TreatmentPlan; next: TreatmentPlan['status'] }

/** Planes de tratamiento del paciente: qué hacer, hasta cuándo, cómo va y por qué se suspendió. */
export function TreatmentPlansSection({ patientId, encounterId = null, readOnly = false }: { patientId: string; encounterId?: string | null; readOnly?: boolean }) {
  const { can } = usePermissions()
  const plans = useTreatmentPlans(patientId)
  const { status } = usePlanMutations()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const manage = !readOnly && can('pharmacy.prescription.issue')
  const follow = can('clinical.medication.administer')
  const rows = plans.data ?? []
  const close = () => setDialog(null)
  const change = (plan: TreatmentPlan, next: TreatmentPlan['status']) => {
    if (needsReason(next)) setDialog({ kind: 'status', plan, next })
    else status.mutate({ id: plan.id, status: next, reason: null, lock_version: plan.lock_version })
  }

  return (
    <section aria-labelledby="plans-title" className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <h2 id="plans-title" className="font-title text-title-md text-on-surface">
          Planes de tratamiento
        </h2>
        {manage && (
          <Button variant="secondary" size="sm" onClick={() => setDialog({ kind: 'edit', plan: null })}>
            <Icon name="add" /> Nuevo plan
          </Button>
        )}
      </div>
      {formMessage(status.error) && <Alert tone="error">{formMessage(status.error)}</Alert>}
      {rows.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">{plans.isPending ? 'Cargando…' : 'Sin planes de tratamiento.'}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-outline-variant">
          {rows.map((plan) => {
            const open = plan.transitions.length > 0
            const overdue = plan.status === 'in_progress' && plan.ends_on !== null && plan.ends_on < today()

            return (
              <li key={plan.id} className="flex flex-col gap-gutter-xs py-gutter-sm font-body text-body-md text-on-surface">
                <span className="flex flex-wrap items-center gap-gutter-xs">
                  <strong>{plan.title}</strong>
                  <Badge tone={tone(plan.status)}>{plan.status_label}</Badge>
                  {overdue && <Badge tone="warning">Pasó su fecha de término</Badge>}
                </span>
                {plan.instructions && <p className="whitespace-pre-wrap">{plan.instructions}</p>}
                <span className="text-on-surface-variant">
                  Desde {day(plan.starts_on)}
                  {plan.ends_on ? ` hasta ${day(plan.ends_on)}` : ''}
                  {plan.next_control_on && open ? ` · control el ${day(plan.next_control_on)}` : ''}
                  {plan.author ? ` · ${plan.author}` : ''}
                </span>
                {plan.prescription_code && (
                  <span className="text-on-surface-variant">
                    Receta {plan.prescription_code}: {plan.prescription_medications.join(', ')}
                    {plan.prescription_status_label && plan.prescription_status_label !== 'Emitida' ? ` (${plan.prescription_status_label.toLowerCase()})` : ''}
                  </span>
                )}
                {plan.status_reason && <span className="text-on-surface-variant">Motivo: {plan.status_reason}</span>}
                <details>
                  <summary className="cursor-pointer text-primary">Historial ({plan.events.length})</summary>
                  <ul className="mt-gutter-xs flex flex-col gap-gutter-xs text-on-surface-variant">
                    {plan.events.map((event) => (
                      <li key={event.id}>
                        {new Date(event.at).toLocaleDateString('es-PE', { timeZone: 'America/Lima' })} · {eventText(event)}
                        {event.author ? ` · ${event.author}` : ''}
                      </li>
                    ))}
                  </ul>
                </details>
                {open && (manage || follow) && (
                  <div className="flex flex-wrap gap-gutter-xs">
                    {follow && (
                      <Button variant="secondary" size="sm" onClick={() => setDialog({ kind: 'follow', plan })}>
                        Anotar seguimiento
                      </Button>
                    )}
                    {manage && (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: 'edit', plan })}>
                          Editar
                        </Button>
                        {plan.transitions.map((next) => (
                          <Button key={next} variant={needsReason(next) ? 'danger-ghost' : 'ghost'} size="sm" disabled={status.isPending} onClick={() => change(plan, next)}>
                            {actionLabel(plan, next)}
                          </Button>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {dialog && (
        <Modal label="Plan de tratamiento" onClose={close}>
          {dialog.kind === 'edit' && <PlanForm patientId={patientId} encounterId={encounterId} plan={dialog.plan} onClose={close} />}
          {dialog.kind === 'follow' && <FollowUpForm plan={dialog.plan} onClose={close} />}
          {dialog.kind === 'status' && <StatusForm plan={dialog.plan} next={dialog.next} onClose={close} />}
        </Modal>
      )}
    </section>
  )
}
