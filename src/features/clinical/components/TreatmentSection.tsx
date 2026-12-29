import { useState, type FormEvent } from 'react'
import { formMessage } from '../../../shared/api'
import { usePermissions } from '../../../shared/auth'
import { useCatalog } from '../../../shared/catalogs'
import { Alert, Badge, Button, FormField, Input, Modal, SegmentedControl, Select } from '../../../shared/ui'
import {
  doseUnitLabel,
  useDosageOptions,
  useTreatment,
  useTreatmentMutations,
  type AdministrationStatus,
  type Prescription,
  type PrescriptionWarning,
} from '../prescriptionsApi'

const when = (iso: string) => new Date(iso).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })

/** Fecha y hora local para el campo «datetime-local» (la hora de la persona, sin zona). */
function localNow(): string {
  const now = new Date()
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset())

  return now.toISOString().slice(0, 16)
}

function itemOptions(prescription: Prescription) {
  return prescription.items.map((item) => ({ value: item.id, label: item.medication?.name ?? 'Medicamento' }))
}

function DispenseForm({ prescription, onDone, onCancel }: { prescription: Prescription; onDone: () => void; onCancel: () => void }) {
  const { dispense } = useTreatmentMutations(prescription.id)
  const dosage = useDosageOptions()
  const [item, setItem] = useState(prescription.items[0]?.id ?? '')
  const [quantity, setQuantity] = useState('')
  const [unit, setUnit] = useState('tablet')
  const [note, setNote] = useState('')
  const message = formMessage(dispense.error)
  const valid = item !== '' && Number(quantity) > 0 && unit !== ''

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || dispense.isPending) return
    dispense.mutate({ prescription_item_id: item, quantity: Number(quantity), quantity_unit: unit, note: note.trim() === '' ? null : note.trim() }, { onSuccess: onDone })
  }

  return (
    <form aria-label="Registrar entrega" onSubmit={submit} className="flex w-[min(92vw,32rem)] flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">Registrar entrega</h2>
      <p className="font-body text-body-md text-on-surface-variant">Anota lo que se entregó al tutor. Entregar un medicamento no significa que ya se haya dado al paciente.</p>
      {message && <Alert tone="error">{message}</Alert>}
      {prescription.items.length > 1 && (
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-on-surface">Medicamento</span>
          <Select aria-label="Medicamento entregado" options={itemOptions(prescription)} value={item} onChange={setItem} />
        </div>
      )}
      <div className="grid gap-gutter-sm sm:grid-cols-2">
        <FormField label="Cantidad">{(controlProps) => <Input {...controlProps} inputMode="decimal" autoFocus value={quantity} onChange={(event) => setQuantity(event.target.value)} />}</FormField>
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-on-surface">Unidad</span>
          <Select aria-label="Unidad entregada" options={(dosage.data?.dose_units ?? []).map((code) => ({ value: code, label: doseUnitLabel(code) }))} value={unit} onChange={setUnit} />
        </div>
      </div>
      <FormField label="Nota" hint="Opcional.">{(controlProps) => <Input {...controlProps} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />}</FormField>
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || dispense.isPending}>
          Guardar entrega
        </Button>
      </div>
    </form>
  )
}

const STATUS_OPTIONS = [
  { value: 'given', label: 'Administrada' },
  { value: 'omitted', label: 'Omitida' },
  { value: 'refused', label: 'Rechazada' },
]

function AdministerForm({ prescription, onDone, onCancel }: { prescription: Prescription; onDone: (warnings: PrescriptionWarning[]) => void; onCancel: () => void }) {
  const { administer } = useTreatmentMutations(prescription.id)
  const dosage = useDosageOptions()
  const routes = useCatalog('administration_route')
  const first = prescription.items[0]
  const [itemId, setItemId] = useState(first?.id ?? '')
  const item = prescription.items.find((row) => row.id === itemId) ?? first
  const [status, setStatus] = useState<AdministrationStatus>('given')
  const [moment, setMoment] = useState(localNow)
  const [dose, setDose] = useState(first?.calculation ? String(first.calculation.per_dose) : '')
  const [unit, setUnit] = useState(first?.calculation?.unit ?? '')
  const [route, setRoute] = useState(first?.route ?? '')
  const [reason, setReason] = useState('')
  const message = formMessage(administer.error)
  const given = status === 'given'
  const valid = itemId !== '' && (given ? Number(dose) > 0 && unit !== '' : reason.trim().length >= 5)

  const pick = (id: string) => {
    setItemId(id)
    const next = prescription.items.find((row) => row.id === id)
    setDose(next?.calculation ? String(next.calculation.per_dose) : '')
    setUnit(next?.calculation?.unit ?? '')
    setRoute(next?.route ?? '')
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || administer.isPending) return
    administer.mutate(
      {
        prescription_item_id: itemId,
        status,
        administered_at: moment === '' ? null : new Date(moment).toISOString(),
        dose_amount: given ? Number(dose) : null,
        dose_unit: given ? unit : null,
        route: given ? route || null : null,
        reason: given ? null : reason.trim(),
      },
      { onSuccess: (response) => onDone(response.warnings) },
    )
  }

  return (
    <form aria-label="Registrar toma" onSubmit={submit} className="flex w-[min(92vw,34rem)] flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">Registrar toma</h2>
      {message && <Alert tone="error">{message}</Alert>}
      {prescription.items.length > 1 && (
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-on-surface">Medicamento</span>
          <Select aria-label="Medicamento de la toma" options={itemOptions(prescription)} value={itemId} onChange={pick} />
        </div>
      )}
      {item?.calculation && (
        <p className="font-body text-body-md text-on-surface-variant">
          Recetado: {item.calculation.per_dose} {item.calculation.unit} por toma{item.frequency_hours ? `, cada ${item.frequency_hours} horas` : ''}.
        </p>
      )}
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-lg text-on-surface">Qué pasó</span>
        <SegmentedControl label="Resultado de la toma" options={STATUS_OPTIONS} value={status} onChange={(next) => setStatus(next as AdministrationStatus)} />
      </div>
      <FormField label="Fecha y hora real">{(controlProps) => <Input {...controlProps} type="datetime-local" value={moment} onChange={(event) => setMoment(event.target.value)} />}</FormField>
      {given ? (
        <div className="grid gap-gutter-sm sm:grid-cols-[8rem_1fr_1fr]">
          <FormField label="Dosis dada">{(controlProps) => <Input {...controlProps} inputMode="decimal" value={dose} onChange={(event) => setDose(event.target.value)} />}</FormField>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-on-surface">Unidad</span>
            <Select
              aria-label="Unidad de la dosis dada"
              options={(dosage.data?.dose_units ?? []).map((code) => ({ value: code, label: doseUnitLabel(code) }))}
              value={unit}
              placeholder="Elige la unidad"
              onChange={setUnit}
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-on-surface">Vía</span>
            <Select aria-label="Vía de la toma" options={(routes.data ?? []).map((row) => ({ value: row.code, label: row.name }))} value={route} placeholder="Elige la vía" onChange={setRoute} />
          </div>
        </div>
      ) : (
        <FormField label="Motivo" hint="Por ejemplo: el paciente vomitó, el tutor no pudo dársela.">
          {(controlProps) => <Input {...controlProps} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />}
        </FormField>
      )}
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || administer.isPending}>
          Guardar toma
        </Button>
      </div>
    </form>
  )
}

interface Voiding {
  kind: 'administration' | 'dispensation'
  id: string
}

function VoidForm({ prescriptionId, target, onDone, onCancel }: { prescriptionId: string; target: Voiding; onDone: () => void; onCancel: () => void }) {
  const { voidAdministration, voidDispensation } = useTreatmentMutations(prescriptionId)
  const mutation = target.kind === 'administration' ? voidAdministration : voidDispensation
  const title = target.kind === 'administration' ? 'Anular el registro de la toma' : 'Anular el registro de la entrega'
  const [reason, setReason] = useState('')
  const message = formMessage(mutation.error)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (reason.trim().length >= 5 && !mutation.isPending) mutation.mutate({ id: target.id, reason: reason.trim() }, { onSuccess: onDone })
  }

  return (
    <form aria-label={title} onSubmit={submit} className="flex w-[min(92vw,30rem)] flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">{title}</h2>
      <p className="font-body text-body-md text-on-surface-variant">El registro no se borra: queda anulado con tu motivo.</p>
      {message && <Alert tone="error">{message}</Alert>}
      <FormField label="Motivo de la anulación">{(controlProps) => <Input {...controlProps} autoFocus value={reason} onChange={(event) => setReason(event.target.value)} />}</FormField>
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" disabled={reason.trim().length < 5 || mutation.isPending}>
          Anular registro
        </Button>
      </div>
    </form>
  )
}

const STATUS_TONE = { given: 'success', omitted: 'warning', refused: 'warning' } as const

/** Entregas y tomas de una receta emitida: lo recetado, lo entregado y lo administrado se anotan por separado. */
export function TreatmentSection({ prescription }: { prescription: Prescription }) {
  const { can } = usePermissions()
  const history = useTreatment(prescription.id, true)
  const [dialog, setDialog] = useState<'dispense' | 'administer' | null>(null)
  const [voiding, setVoiding] = useState<Voiding | null>(null)
  const [warnings, setWarnings] = useState<PrescriptionWarning[]>([])
  const names = new Map(prescription.items.map((item) => [item.id, item.medication?.name ?? 'Medicamento']))
  const dispensations = history.data?.dispensations ?? []
  const administrations = history.data?.administrations ?? []

  return (
    <section aria-label={`Tratamiento de ${prescription.code ?? 'la receta'}`} className="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-sm">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <h4 className="font-label text-label-lg text-on-surface">Entregas y tomas</h4>
        <div className="flex flex-wrap gap-gutter-xs">
          {can('pharmacy.dispensation.record') && (
            <Button variant="ghost" size="sm" onClick={() => setDialog('dispense')}>
              Registrar entrega
            </Button>
          )}
          {can('clinical.medication.administer') && (
            <Button variant="ghost" size="sm" onClick={() => setDialog('administer')}>
              Registrar toma
            </Button>
          )}
        </div>
      </div>
      {warnings.map((warning) => (
        <Alert key={warning.code} tone="info">
          {warning.message}
        </Alert>
      ))}
      {dispensations.length === 0 && administrations.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">{history.isLoading ? 'Cargando…' : 'Todavía no se registró ninguna entrega ni toma.'}</p>
      ) : (
        <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-on-surface">
          {dispensations.map((row) => (
            <li key={row.id} className={`flex flex-wrap items-center gap-gutter-xs ${row.voided_at ? 'text-on-surface-variant line-through' : ''}`}>
              <Badge tone="neutral">Entregada</Badge>
              <span>
                {names.get(row.prescription_item_id)}: {row.quantity} {doseUnitLabel(row.quantity_unit)} · {when(row.dispensed_at)} · {row.by}
              </span>
              {row.voided_at ? (
                <span className="no-underline">Anulada: {row.void_reason}</span>
              ) : (
                can('pharmacy.dispensation.record') && (
                  <Button variant="danger-ghost" size="sm" aria-label={`Anular la entrega de las ${when(row.dispensed_at)}`} onClick={() => setVoiding({ kind: 'dispensation', id: row.id })}>
                    Anular
                  </Button>
                )
              )}
            </li>
          ))}
          {administrations.map((row) => (
            <li key={row.id} className={`flex flex-wrap items-center gap-gutter-xs ${row.voided_at ? 'text-on-surface-variant line-through' : ''}`}>
              <Badge tone={STATUS_TONE[row.status]}>{row.status_label}</Badge>
              <span>
                {names.get(row.prescription_item_id)}
                {row.dose_amount !== null && `: ${row.dose_amount} ${doseUnitLabel(row.dose_unit ?? '')}`}
                {row.reason && ` · ${row.reason}`} · {when(row.administered_at)} · {row.by}
              </span>
              {row.voided_at ? (
                <span className="no-underline">Anulada: {row.void_reason}</span>
              ) : (
                can('clinical.medication.administer') && (
                  <Button variant="danger-ghost" size="sm" aria-label={`Anular la toma de las ${when(row.administered_at)}`} onClick={() => setVoiding({ kind: 'administration', id: row.id })}>
                    Anular
                  </Button>
                )
              )}
            </li>
          ))}
        </ul>
      )}
      {dialog === 'dispense' && (
        <Modal label="Registrar entrega" onClose={() => setDialog(null)}>
          <DispenseForm prescription={prescription} onDone={() => setDialog(null)} onCancel={() => setDialog(null)} />
        </Modal>
      )}
      {dialog === 'administer' && (
        <Modal label="Registrar toma" onClose={() => setDialog(null)}>
          <AdministerForm
            prescription={prescription}
            onDone={(found) => {
              setWarnings(found)
              setDialog(null)
            }}
            onCancel={() => setDialog(null)}
          />
        </Modal>
      )}
      {voiding && (
        <Modal label={voiding.kind === 'administration' ? 'Anular registro de toma' : 'Anular registro de entrega'} onClose={() => setVoiding(null)}>
          <VoidForm prescriptionId={prescription.id} target={voiding} onDone={() => setVoiding(null)} onCancel={() => setVoiding(null)} />
        </Modal>
      )}
    </section>
  )
}
