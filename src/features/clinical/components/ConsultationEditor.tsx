import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { fieldErrors } from '../../../shared/api'
import { usePermissions } from '../../../shared/auth'
import { PatientAlertList, usePatientAlerts } from '../../../shared/patients'
import { Alert, Badge, Button, FormField, Input, Modal, SegmentedControl, Spinner, Tabs, Textarea } from '../../../shared/ui'
import {
  clinicalMessage,
  closeBlockers,
  isConflict,
  useEncounter,
  useEncounterForm,
  useEncounterMutations,
  type Encounter,
  type EncounterPatch,
  type ExamEntry,
} from '../api'
import { AddendumForm } from './AddendumForm'
import { AttachmentsSection } from '../../../shared/attachments'
import { ConsultationHelpers } from './ConsultationHelpers'
import { DiagnosisPanel } from './DiagnosisPanel'
import { ExamPanel } from './ExamPanel'
import { ExtraFields } from './ExtraFields'
import { PrescriptionPanel } from './PrescriptionPanel'
import { TreatmentPlansSection } from './TreatmentPlansSection'
import { VitalsPanel } from './VitalsPanel'

const EMPTY: EncounterPatch = { fields: {}, exam: {}, answers: {} }
const AUTOSAVE_MS = 1500

const TABS = [
  { value: 'history', label: 'Motivo y anamnesis' },
  { value: 'exam', label: 'Examen físico' },
  { value: 'assessment', label: 'Evaluación y plan' },
  { value: 'close', label: 'Cierre' },
]

function readField(encounter: Encounter, name: string): string {
  if (name.startsWith('an_')) return encounter.anamnesis[name] ?? ''
  const value = (encounter as unknown as Record<string, unknown>)[name]
  return typeof value === 'string' ? value : ''
}

/** Quita del pendiente lo que ya se guardó, para no reenviarlo ni perder lo que se escribió mientras tanto. */
function subtract(current: EncounterPatch, sent: EncounterPatch): EncounterPatch {
  const fields = { ...current.fields }
  for (const [name, value] of Object.entries(sent.fields)) if (fields[name] === value) delete fields[name]
  const exam = { ...current.exam }
  for (const [key, change] of Object.entries(sent.exam)) {
    const now = exam[key]
    if (now && (Object.keys(now) as (keyof ExamEntry)[]).every((prop) => now[prop] === change[prop])) delete exam[key]
  }
  const answers = { ...current.answers }
  for (const [key, value] of Object.entries(sent.answers)) if (answers[key] === value) delete answers[key]
  return { fields, exam, answers }
}

const toLocalInput = (iso: string) => {
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const formatWhen = (iso: string) => new Date(iso).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' })

/** Pantalla de la consulta: se completa por pestañas, se guarda sola y se cierra cuando está completa. */
export function ConsultationEditor({ id, onBack }: { id: string; onBack: () => void }) {
  const { can } = usePermissions()
  const navigate = useNavigate()
  const encounterQuery = useEncounter(id)
  const definition = useEncounterForm()
  const mutations = useEncounterMutations(id)
  const { mutate: saveDraft, isPending: saving, isError: saveFailed, error: saveError } = mutations.save
  const encounter = encounterQuery.data
  const alerts = usePatientAlerts(encounter?.patient?.id ?? null)
  const [tab, setTab] = useState('history')
  const [patch, setPatch] = useState<EncounterPatch>(EMPTY)
  const [conflict, setConflict] = useState(false)
  const [summary, setSummary] = useState('')
  const [addendumOpen, setAddendumOpen] = useState(false)
  const [editingTime, setEditingTime] = useState(false)

  const dirty = [patch.fields, patch.exam, patch.answers].some((part) => Object.keys(part).length > 0)
  const closed = encounter?.status === 'closed'
  const lockVersion = encounter?.lock_version

  // Autoguardado: el borrador vive en el servidor (R3), nunca en el navegador.
  useEffect(() => {
    if (!dirty || conflict || closed || saving || lockVersion === undefined) return
    const sent = patch
    const timer = setTimeout(() => {
      saveDraft(
        { lockVersion, patch: sent },
        {
          onSuccess: () => setPatch((current) => subtract(current, sent)),
          onError: (error) => {
            if (isConflict(error)) setConflict(true)
          },
        },
      )
    }, AUTOSAVE_MS)
    return () => clearTimeout(timer)
  }, [patch, dirty, conflict, closed, saving, lockVersion, saveDraft])

  if (encounterQuery.isLoading || definition.isLoading) return <Spinner />
  if (encounterQuery.isError || !encounter || !definition.data) return <Alert tone="error">No se pudo cargar la consulta.</Alert>

  const form = definition.data
  const readOnly = closed || conflict
  const errors = fieldErrors(saveError)
  const value = (name: string): string => (name in patch.fields ? (patch.fields[name] ?? '') : readField(encounter, name))
  const setField = (name: string, next: string) => setPatch((current) => ({ ...current, fields: { ...current.fields, [name]: next } }))
  const examValues: Record<string, ExamEntry> = { ...encounter.exam }
  for (const [key, change] of Object.entries(patch.exam)) examValues[key] = { ...examValues[key]!, ...change }
  const setExam = (key: string, change: Partial<ExamEntry>) =>
    setPatch((current) => ({ ...current, exam: { ...current.exam, [key]: { ...current.exam[key], ...change } } }))

  const occurredValue = 'occurred_at' in patch.fields ? (patch.fields['occurred_at'] ?? '') : toLocalInput(encounter.occurred_at)
  // El servidor decide si es tardío (con su reloj); aquí solo se muestra el campo del motivo cuando la persona cambió la hora.
  const looksLate = encounter.is_late || 'occurred_at' in patch.fields

  const status = conflict
    ? 'Otra persona modificó esta consulta'
    : saving
      ? 'Guardando…'
      : saveFailed
        ? 'No se pudo guardar'
        : dirty
          ? 'Cambios sin guardar'
          : 'Todo guardado'

  const written = Object.fromEntries(['reason', ...Object.keys(form.anamnesis), 'assessment', 'plan'].map((name) => [name, value(name).trim()]).filter(([, text]) => text !== ''))
  // Una plantilla solo llena lo que está vacío: nunca pisa lo que ya se escribió.
  const applyTemplate = (fields: Record<string, string>) => {
    for (const [name, text] of Object.entries(fields)) if (value(name).trim() === '') setField(name, text)
  }
  const copiedLabels = (encounter.copied?.fields ?? []).map((name) => form.anamnesis[name] ?? (name === 'assessment' ? 'Evaluación' : name === 'plan' ? 'Plan' : name))

  const closeBlocked = closeBlockers(mutations.close.error)
  const blockers = closeBlocked.length > 0 ? closeBlocked : encounter.missing

  return (
    <section aria-labelledby="consultation-title" className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-sm">
        <Button variant="secondary" size="sm" onClick={onBack} className="self-start">
          ‹ Volver a las consultas
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 id="consultation-title" className="font-headline text-headline-lg text-on-surface">
              {encounter.patient?.name ?? 'Paciente'} · {encounter.kind_label}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {encounter.code} · Tutor: {encounter.client?.name ?? 'sin titular identificado'} · Atiende: {encounter.staff?.name ?? '—'} · {formatWhen(encounter.occurred_at)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Badge tone={closed ? 'success' : 'warning'}>{encounter.status_label}</Badge>
            {encounter.patient && (
              <Button variant="ghost" size="sm" onClick={() => void navigate(`/historias?historia=${encounter.patient?.id}`)}>
                Ver historia del paciente
              </Button>
            )}
            {encounter.patient && can('followup.record.manage') && (
              <Button variant="ghost" size="sm" onClick={() => void navigate(`/seguimientos?paciente=${encounter.patient?.id}&consulta=${id}`)}>
                Programar seguimiento
              </Button>
            )}
            {encounter.is_late && <Badge tone="danger">Registro tardío</Badge>}
            <span role="status" className="font-label text-label-md text-on-surface-variant">
              {closed ? '' : status}
            </span>
          </div>
        </div>
      </header>

      <PatientAlertList alerts={alerts.data ?? []} />

      {conflict && (
        <Alert tone="error">
          Otra persona guardó cambios en esta consulta mientras la editabas. Para no pisar su trabajo, recárgala: lo que escribiste después de tu último guardado no se conserva.
          <div className="mt-gutter-sm">
            <Button
              onClick={() => {
                setPatch(EMPTY)
                setConflict(false)
                void encounterQuery.refetch()
              }}
            >
              Recargar la consulta
            </Button>
          </div>
        </Alert>
      )}
      {saveFailed && !conflict && clinicalMessage(saveError) && <Alert tone="error">{clinicalMessage(saveError)}</Alert>}

      {!readOnly && (
        <ConsultationHelpers
          current={written}
          onApply={applyTemplate}
          busy={dirty || saving || lockVersion === undefined}
          copying={mutations.copyPrevious.isPending}
          onCopyPrevious={() => mutations.copyPrevious.mutate(encounter.lock_version)}
        />
      )}
      {mutations.copyPrevious.isError && <Alert tone="error">{clinicalMessage(mutations.copyPrevious.error) ?? 'No se pudo copiar de la última consulta.'}</Alert>}
      {copiedLabels.length > 0 && (
        <Alert tone="info">
          Copiado de {encounter.copied?.code}: {copiedLabels.join(', ')}. {closed ? 'No se modificó antes de cerrar.' : 'Revísalo antes de cerrar.'}
        </Alert>
      )}

      <Tabs label="Partes de la consulta" items={TABS} value={tab} onChange={setTab} />

      {tab === 'history' && (
        <div role="region" aria-label="Motivo y anamnesis" className="flex flex-col gap-gutter-md">
          <FormField label="Motivo de la consulta" error={errors['reason']}>
            {(controlProps) => <Input {...controlProps} disabled={readOnly} value={value('reason')} onChange={(event) => setField('reason', event.target.value)} />}
          </FormField>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-on-surface">¿Quién cuenta lo que le pasa?</span>
            <SegmentedControl
              label="Quién informa"
              options={Object.entries(form.reporters).map(([key, label]) => ({ value: key, label }))}
              value={value('reported_by') || null}
              disabled={readOnly}
              onChange={(next) => setField('reported_by', next)}
            />
          </div>
          <div className="grid gap-gutter-md md:grid-cols-2">
            {Object.entries(form.anamnesis).map(([field, label]) => (
              <FormField key={field} label={label} error={errors[field]}>
                {(controlProps) => (
                  <Textarea {...controlProps} rows={2} disabled={readOnly} value={value(field)} onChange={(event) => setField(field, event.target.value)} />
                )}
              </FormField>
            ))}
          </div>
          {!closed && (
            <div className="flex flex-col gap-gutter-sm rounded-lg bg-surface-container-low p-gutter-md">
              <p className="font-body text-body-md text-on-surface">
                Atención del {formatWhen(encounter.occurred_at)}.{' '}
                {!editingTime && (
                  <Button variant="ghost" size="sm" onClick={() => setEditingTime(true)}>
                    ¿Ocurrió antes?
                  </Button>
                )}
              </p>
              {editingTime && (
                <>
                  <FormField label="Cuándo ocurrió la atención" error={errors['occurred_at']}>
                    {(controlProps) => (
                      <Input
                        {...controlProps}
                        type="datetime-local"
                        value={occurredValue}
                        onChange={(event) => setField('occurred_at', event.target.value ? new Date(event.target.value).toISOString() : '')}
                      />
                    )}
                  </FormField>
                  {looksLate && (
                    <FormField label="¿Por qué se registra ahora?" error={errors['late_reason']} hint="Por ejemplo: se cayó el internet y se atendió en papel.">
                      {(controlProps) => (
                        <Input {...controlProps} value={value('late_reason')} onChange={(event) => setField('late_reason', event.target.value)} />
                      )}
                    </FormField>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'exam' && (
        <div role="region" aria-label="Examen físico" className="flex flex-col gap-gutter-md">
          <VitalsPanel encounterId={id} readings={encounter.vitals} readOnly={closed} />
          {!closed && (
            <div className="flex flex-wrap items-center gap-gutter-md">
              <Button
                variant="secondary"
                disabled={dirty || saving || conflict || mutations.allNormal.isPending}
                onClick={() => mutations.allNormal.mutate(encounter.lock_version, { onError: (error) => isConflict(error) && setConflict(true) })}
              >
                Marcar lo no evaluado como normal
              </Button>
              <span className="font-body text-body-md text-on-surface-variant">Solo marca lo que seguía «no evaluado». Lo anormal no se toca.</span>
            </div>
          )}
          <ExamPanel definition={form} values={examValues} readOnly={readOnly} onChange={setExam} />
          <ExtraFields
            forms={encounter.forms ?? []}
            pending={patch.answers}
            readOnly={readOnly}
            onChange={(key, next) => setPatch((current) => ({ ...current, answers: { ...current.answers, [key]: next } }))}
          />
        </div>
      )}

      {tab === 'assessment' && (
        <div role="region" aria-label="Evaluación y plan" className="flex flex-col gap-gutter-md">
          <DiagnosisPanel encounterId={id} patientId={encounter.patient?.id ?? null} species={encounter.patient?.species ?? null} rows={encounter.diagnoses} readOnly={closed} />
          <PrescriptionPanel encounterId={id} patientId={encounter.patient?.id ?? null} patientName={encounter.patient?.name ?? null} readOnly={closed} />
          {encounter.patient && <TreatmentPlansSection patientId={encounter.patient.id} encounterId={id} />}
          {encounter.patient && <AttachmentsSection patientId={encounter.patient.id} encounterId={id} />}
          <FormField label="Evaluación o impresión clínica" error={errors['assessment']}>
            {(controlProps) => <Textarea {...controlProps} rows={4} disabled={readOnly} value={value('assessment')} onChange={(event) => setField('assessment', event.target.value)} />}
          </FormField>
          <div className="grid gap-gutter-md md:grid-cols-2">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">Gravedad</span>
              <SegmentedControl
                label="Gravedad"
                options={Object.entries(form.severities).map(([key, label]) => ({ value: key, label }))}
                value={value('severity') || null}
                disabled={readOnly}
                onChange={(next) => setField('severity', next)}
              />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">Pronóstico</span>
              <SegmentedControl
                label="Pronóstico"
                options={Object.entries(form.prognoses).map(([key, label]) => ({ value: key, label }))}
                value={value('prognosis') || null}
                disabled={readOnly}
                onChange={(next) => setField('prognosis', next)}
              />
            </div>
          </div>
          <FormField label="Plan" hint="Tratamiento, exámenes, cuidados, dieta y seguimiento." error={errors['plan']}>
            {(controlProps) => <Textarea {...controlProps} rows={4} disabled={readOnly} value={value('plan')} onChange={(event) => setField('plan', event.target.value)} />}
          </FormField>
          {can('clinical.note.view_restricted') && (
            <FormField label="Nota restringida" hint="Solo la ve quien tiene acceso a notas restringidas." error={errors['restricted_note']}>
              {(controlProps) => (
                <Textarea {...controlProps} rows={3} disabled={readOnly} value={value('restricted_note')} onChange={(event) => setField('restricted_note', event.target.value)} />
              )}
            </FormField>
          )}
        </div>
      )}

      {tab === 'close' && (
        <div role="region" aria-label="Cierre" className="flex flex-col gap-gutter-md">
          {closed ? (
            <>
              <Alert tone="info">Consulta cerrada el {encounter.closed_at ? formatWhen(encounter.closed_at) : ''}. Ya no se edita: se corrige con una adenda.</Alert>
              <article className="flex flex-col gap-gutter-xs rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
                <h2 className="font-title text-title-md text-on-surface">Resumen de la atención</h2>
                <p className="whitespace-pre-line font-body text-body-md text-on-surface">{encounter.closing_summary}</p>
              </article>
              <section aria-label="Adendas" className="flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <h2 className="font-title text-title-md text-on-surface">Adendas ({encounter.addenda.length})</h2>
                  {can('clinical.addendum.create') && <Button onClick={() => setAddendumOpen(true)}>Agregar una adenda</Button>}
                </div>
                {encounter.addenda.length === 0 && <p className="font-body text-body-md text-on-surface-variant">Todavía no hay adendas.</p>}
                <ul className="flex flex-col gap-gutter-sm">
                  {encounter.addenda.map((addendum) => (
                    <li key={addendum.id} className="flex flex-col gap-gutter-xs rounded-lg bg-surface-container-low p-gutter-md">
                      <span className="font-label text-label-md text-on-surface-variant">
                        {addendum.author ?? 'Alguien'} · {formatWhen(addendum.created_at)} · {addendum.reason}
                      </span>
                      <p className="whitespace-pre-line font-body text-body-md text-on-surface">{addendum.body}</p>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          ) : (
            <>
              {blockers.length > 0 ? (
                <Alert tone="info">
                  <p className="font-label text-label-lg">Antes de cerrar falta:</p>
                  <ul className="list-disc pl-gutter-lg">
                    {blockers.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </Alert>
              ) : (
                <Alert tone="info">La consulta está completa. Escribe el resumen y ciérrala.</Alert>
              )}
              <FormField label="Resumen de la atención" hint="Lo que se le explica al tutor y queda en el expediente." error={fieldErrors(mutations.close.error)['closing_summary']}>
                {(controlProps) => <Textarea {...controlProps} rows={4} value={summary} onChange={(event) => setSummary(event.target.value)} />}
              </FormField>
              {clinicalMessage(mutations.close.error) && <Alert tone="error">{clinicalMessage(mutations.close.error)}</Alert>}
              {can('clinical.encounter.close') ? (
                <div>
                  <Button
                    disabled={dirty || saving || conflict || blockers.length > 0 || summary.trim().length < 10 || mutations.close.isPending}
                    onClick={() => mutations.close.mutate({ lockVersion: encounter.lock_version, summary: summary.trim() }, { onError: (error) => isConflict(error) && setConflict(true) })}
                  >
                    Cerrar consulta
                  </Button>
                </div>
              ) : (
                <p className="font-body text-body-md text-on-surface-variant">Tu perfil puede completar la consulta; la cierra un veterinario.</p>
              )}
            </>
          )}
        </div>
      )}

      {addendumOpen && (
        <Modal label="Nueva adenda" onClose={() => setAddendumOpen(false)}>
          <AddendumForm encounterId={encounter.id} onDone={() => setAddendumOpen(false)} onCancel={() => setAddendumOpen(false)} />
        </Modal>
      )}
    </section>
  )
}
