import { useState, type FormEvent } from 'react'
import { formMessage } from '../../../shared/api'
import { usePermissions } from '../../../shared/auth'
import { printHtml } from '../../../shared/print'
import { Alert, Badge, Button, FormField, Icon, Input, Modal, Textarea } from '../../../shared/ui'
import { buildPrescriptionHtml } from '../prescriptionPrint'
import {
  safetyConflicts,
  doseUnitLabel,
  usePrescriptionMutations,
  usePrescriptions,
  type SafetyConflict,
  type Prescription,
} from '../prescriptionsApi'
import { PrescriptionForm } from './PrescriptionForm'
import { ReactionDialog } from './ReactionDialog'
import { TreatmentSection } from './TreatmentSection'

const STATUS_TONE = { draft: 'neutral', issued: 'success', superseded: 'neutral', void: 'danger' } as const

function doseLine(item: Prescription['items'][number]): string {
  const total = item.calculation !== null && item.calculation.weight_kg !== null ? ` → ${item.calculation.per_dose} ${item.calculation.unit} por toma` : ''
  const every = item.frequency_hours === null ? '' : ` cada ${item.frequency_hours} h`
  const days = item.duration_days === null ? '' : ` por ${item.duration_days} días`

  return `${item.dose_amount} ${doseUnitLabel(item.dose_unit)}${total}${every}${days}`
}

/** Pide el motivo de prescribir pese a una alergia o contraindicación: queda en la receta y en la revisión (C14). */
function SafetyDialog({ conflicts, busy, error, onConfirm, onCancel }: { conflicts: SafetyConflict[]; busy: boolean; error: string | null; onConfirm: (reasons: Record<string, string>) => void; onCancel: () => void }) {
  const medications = [...new Map(conflicts.map((conflict) => [conflict.medication_id, conflict.medication])).entries()]
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const complete = medications.every(([id]) => (reasons[id] ?? '').trim().length >= 10)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (complete && !busy) onConfirm(reasons)
  }

  return (
    <form aria-label="Revisa antes de emitir" onSubmit={submit} className="flex w-[min(92vw,36rem)] flex-col gap-gutter-md rounded-lg border border-error bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-error">Revisa antes de emitir</h2>
      <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-on-surface">
        {conflicts.map((conflict) => (
          <li key={`${conflict.medication_id}-${'allergy_id' in conflict ? conflict.allergy_id : conflict.contraindication_id}`}>
            {'allergy_id' in conflict ? (
              <>
                <strong>{conflict.medication}</strong> choca con la alergia a <strong>{conflict.substance}</strong>
              </>
            ) : (
              <>
                <strong>{conflict.medication}</strong> no se recomienda con <strong>{conflict.matched}</strong>
                {conflict.note && <span className="block text-on-surface-variant">{conflict.note}</span>}
              </>
            )}
          </li>
        ))}
      </ul>
      <p className="font-body text-body-md text-on-surface-variant">Para emitir igual, explica por qué. El motivo queda registrado con tu nombre.</p>
      {error && <Alert tone="error">{error}</Alert>}
      {medications.map(([id, name]) => (
        <FormField key={id} label={`Motivo para ${name}`} hint="Mínimo 10 caracteres.">
          {(controlProps) => <Textarea {...controlProps} rows={2} maxLength={300} value={reasons[id] ?? ''} onChange={(event) => setReasons((current) => ({ ...current, [id]: event.target.value }))} />}
        </FormField>
      ))}
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Volver a revisar
        </Button>
        <Button type="submit" variant="danger" disabled={!complete || busy}>
          Emitir de todos modos
        </Button>
      </div>
    </form>
  )
}

function VoidDialog({ prescription, patientId, onDone, onCancel }: { prescription: Prescription; patientId: string; onDone: () => void; onCancel: () => void }) {
  const { void: voidPrescription } = usePrescriptionMutations(patientId)
  const [reason, setReason] = useState('')
  const message = formMessage(voidPrescription.error)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (reason.trim().length >= 5 && !voidPrescription.isPending) voidPrescription.mutate({ id: prescription.id, reason: reason.trim() }, { onSuccess: onDone })
  }

  return (
    <form aria-label="Anular receta" onSubmit={submit} className="flex w-[min(92vw,32rem)] flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">Anular la receta {prescription.code}</h2>
      <p className="font-body text-body-md text-on-surface-variant">La receta queda anulada pero conserva su número.</p>
      {message && <Alert tone="error">{message}</Alert>}
      <FormField label="Motivo de la anulación">{(controlProps) => <Input {...controlProps} autoFocus value={reason} onChange={(event) => setReason(event.target.value)} />}</FormField>
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" disabled={reason.trim().length < 5 || voidPrescription.isPending}>
          Anular receta
        </Button>
      </div>
    </form>
  )
}

function Card({ prescription, patientId, patientName, encounterId, readOnly }: { prescription: Prescription; patientId: string; patientName: string | null; encounterId: string; readOnly: boolean }) {
  const { can } = usePermissions()
  const mutations = usePrescriptionMutations(patientId)
  const [dialog, setDialog] = useState<'reaction' | 'edit' | 'safety' | 'void' | null>(null)
  const [conflicts, setConflicts] = useState<SafetyConflict[]>([])
  const issuer = can('pharmacy.prescription.issue')
  const draft = prescription.status === 'draft'
  const message = formMessage(mutations.issue.error) ?? formMessage(mutations.revise.error) ?? formMessage(mutations.discard.error)

  const issue = (reasons: Record<string, string>) =>
    mutations.issue.mutate(
      { id: prescription.id, lockVersion: prescription.lock_version, overrides: Object.entries(reasons).map(([medication_id, reason]) => ({ medication_id, reason: reason.trim() })) },
      {
        onSuccess: () => setDialog(null),
        onError: (error) => {
          const found = safetyConflicts(error)
          if (found.length > 0) {
            setConflicts(found)
            setDialog('safety')
          }
        },
      },
    )

  return (
    <li className="flex flex-col gap-gutter-sm rounded-md bg-surface-container-low p-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <span className="flex flex-wrap items-center gap-gutter-xs font-title text-title-md text-on-surface">
          {prescription.code ?? 'Borrador'}
          {prescription.version > 1 && <span className="font-label text-label-md text-on-surface-variant">versión {prescription.version}</span>}
          <Badge tone={STATUS_TONE[prescription.status]}>{prescription.status_label}</Badge>
          {prescription.allergy_overrides > 0 && <Badge tone="warning">Emitida con alergia</Badge>}
          {(prescription.contraindication_overrides ?? 0) > 0 && <Badge tone="warning">Emitida con contraindicación</Badge>}
        </span>
        <span className="font-label text-label-md text-on-surface-variant">{prescription.prescriber?.name}</span>
      </div>
      <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-on-surface">
        {prescription.items.map((item) => (
          <li key={item.id}>
            <strong>{item.medication?.name}</strong> · {doseLine(item)} · {item.route}
          </li>
        ))}
      </ul>
      {prescription.void_reason && <p className="font-body text-body-md text-error">Anulada: {prescription.void_reason}</p>}
      {draft &&
        prescription.warnings.map((warning) => (
          <Alert key={warning.message} tone="info">
            {warning.message}
          </Alert>
        ))}
      {message && dialog !== 'safety' && <Alert tone="error">{message}</Alert>}
      <div className="flex flex-wrap items-center gap-gutter-xs">
        {draft && issuer && !readOnly && (
          <>
            <Button size="sm" disabled={mutations.issue.isPending} onClick={() => issue({})}>
              Emitir receta
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setDialog('edit')}>
              Editar
            </Button>
            <Button variant="danger-ghost" size="sm" disabled={mutations.discard.isPending} onClick={() => mutations.discard.mutate(prescription.id)}>
              Descartar
            </Button>
          </>
        )}
        {prescription.status !== 'draft' && (
          <Button variant="ghost" size="sm" onClick={() => printHtml(buildPrescriptionHtml(prescription, patientName, null))}>
            Imprimir
          </Button>
        )}
        {prescription.status === 'issued' && can('clinical.medication.administer') && (
          <Button variant="ghost" size="sm" onClick={() => setDialog('reaction')}>
            Reacción adversa
          </Button>
        )}
        {prescription.status === 'issued' && can('pharmacy.prescription.modify') && (
          <Button variant="secondary" size="sm" disabled={mutations.revise.isPending} onClick={() => mutations.revise.mutate(prescription.id)}>
            Modificar
          </Button>
        )}
        {prescription.status === 'issued' && can('pharmacy.prescription.void') && (
          <Button variant="danger-ghost" size="sm" onClick={() => setDialog('void')}>
            Anular
          </Button>
        )}
      </div>
      {prescription.status === 'issued' && <TreatmentSection prescription={prescription} />}
      {dialog === 'edit' && (
        <Modal label="Editar receta" onClose={() => setDialog(null)}>
          <PrescriptionForm patientId={patientId} encounterId={encounterId} existing={prescription} onDone={() => setDialog(null)} onCancel={() => setDialog(null)} />
        </Modal>
      )}
      {dialog === 'safety' && (
        <Modal label="Revisa antes de emitir" onClose={() => setDialog(null)}>
          <SafetyDialog conflicts={conflicts} busy={mutations.issue.isPending} error={message} onConfirm={issue} onCancel={() => setDialog(null)} />
        </Modal>
      )}
      {dialog === 'reaction' && (
        <Modal label="Reacción adversa" onClose={() => setDialog(null)}>
          <ReactionDialog prescription={prescription} onDone={() => setDialog(null)} onCancel={() => setDialog(null)} />
        </Modal>
      )}
      {dialog === 'void' && (
        <Modal label="Anular receta" onClose={() => setDialog(null)}>
          <VoidDialog prescription={prescription} patientId={patientId} onDone={() => setDialog(null)} onCancel={() => setDialog(null)} />
        </Modal>
      )}
    </li>
  )
}

/** Recetas de la consulta con un «+» para crear una. Emitir exige credencial vigente y revisa las alergias del paciente. */
export function PrescriptionPanel({ encounterId, patientId, patientName, readOnly }: { encounterId: string; patientId: string | null; patientName: string | null; readOnly: boolean }) {
  const { can } = usePermissions()
  const prescriptions = usePrescriptions(patientId, encounterId)
  const [open, setOpen] = useState(false)
  if (patientId === null) return null
  const rows = prescriptions.data ?? []

  return (
    <section aria-labelledby="prescriptions-title" className="flex flex-col gap-gutter-sm">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <h3 id="prescriptions-title" className="font-title text-title-md text-on-surface">
          Recetas
        </h3>
        {!readOnly && can('pharmacy.prescription.issue') && (
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            <Icon name="add" /> Nueva receta
          </Button>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">{prescriptions.isLoading ? 'Cargando…' : 'Todavía no hay recetas en esta consulta.'}</p>
      ) : (
        <ul className="flex flex-col gap-gutter-sm">
          {rows.map((prescription) => (
            <Card key={prescription.id} prescription={prescription} patientId={patientId} patientName={patientName} encounterId={encounterId} readOnly={readOnly} />
          ))}
        </ul>
      )}
      {open && (
        <Modal label="Nueva receta" onClose={() => setOpen(false)}>
          <PrescriptionForm patientId={patientId} encounterId={encounterId} existing={null} onDone={() => setOpen(false)} onCancel={() => setOpen(false)} />
        </Modal>
      )}
    </section>
  )
}
