import { useState, type FormEvent } from 'react'
import { formMessage } from '../../../shared/api'
import { useCatalog } from '../../../shared/catalogs'
import { Alert, Button, FormField, Icon, Input, Select, Textarea } from '../../../shared/ui'
import {
  doseUnitLabel,
  useDosageOptions,
  useDoseContext,
  useMedicationSearch,
  usePrescriptionMutations,
  type DoseContext,
  type Medication,
  type Prescription,
  type PrescriptionLineInput,
} from '../prescriptionsApi'
import { previewDose } from '../doseCalc'

interface Line {
  key: string
  medication: Medication
  dose_amount: string
  dose_unit: string
  route: string
  frequency_hours: string
  duration_days: string
  instructions: string
}

let counter = 0
const newKey = () => `line-${(counter += 1)}`

function fromExisting(prescription: Prescription): Line[] {
  return prescription.items.flatMap((item) =>
    item.medication === null
      ? []
      : [
          {
            key: newKey(),
            medication: item.medication,
            dose_amount: String(item.dose_amount),
            dose_unit: item.dose_unit,
            route: item.route,
            frequency_hours: item.frequency_hours === null ? '' : String(item.frequency_hours),
            duration_days: item.duration_days === null ? '' : String(item.duration_days),
            instructions: item.instructions ?? '',
          },
        ],
  )
}

function toInput(line: Line): PrescriptionLineInput {
  return {
    medication_id: line.medication.id,
    dose_amount: Number(line.dose_amount),
    dose_unit: line.dose_unit,
    route: line.route,
    frequency_hours: line.frequency_hours === '' ? null : Number(line.frequency_hours),
    duration_days: line.duration_days === '' ? null : Number(line.duration_days),
    instructions: line.instructions.trim() === '' ? null : line.instructions.trim(),
  }
}

const lineIsValid = (line: Line) => Number(line.dose_amount) > 0 && line.dose_unit !== '' && line.route !== ''

function MedicationPicker({ taken, onPick, onClose }: { taken: Set<string>; onPick: (medication: Medication) => void; onClose: () => void }) {
  const [search, setSearch] = useState('')
  const results = useMedicationSearch(search, true)

  return (
    <div role="group" aria-label="Elegir medicamento" className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant p-gutter-md">
      <Input aria-label="Buscar medicamento" autoFocus placeholder="Buscar por nombre o principio activo…" value={search} onChange={(event) => setSearch(event.target.value)} />
      <ul className="flex max-h-56 flex-col overflow-y-auto">
        {(results.data ?? []).length === 0 && <li className="p-gutter-sm font-body text-body-md text-on-surface-variant">{results.isLoading ? 'Buscando…' : 'No hay medicamentos con ese nombre.'}</li>}
        {(results.data ?? []).map((medication) => (
          <li key={medication.id} className="border-b border-outline-variant last:border-b-0">
            <button
              type="button"
              disabled={taken.has(medication.id)}
              onClick={() => onPick(medication)}
              className="flex w-full flex-col p-gutter-sm text-left hover:bg-surface-container-low disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="font-title text-title-md text-on-surface">{medication.name}</span>
              <span className="font-label text-label-md text-on-surface-variant">
                {[medication.active_ingredient, medication.concentration, medication.is_controlled ? 'Controlado' : null].filter(Boolean).join(' · ')}
                {taken.has(medication.id) ? ' · ya está en la receta' : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={onClose}>
          Cerrar lista
        </Button>
      </div>
    </div>
  )
}

/** Cuánto dar, calculado mientras se escribe, y si pasa el máximo de la especie. */
function DoseHelp({ line, context }: { line: Line; context: DoseContext | undefined }) {
  const preview = context === undefined ? null : previewDose(line, context)
  if (preview === null) return null

  return (
    <div role="status" aria-label={`Cálculo de ${line.medication.name}`} className="flex flex-col gap-gutter-xs">
      {preview.summary.length > 0 && <p className="font-body text-body-md text-on-surface">{preview.summary.join(' · ')}</p>}
      {preview.warnings.map((warning) => (
        <Alert key={warning} tone="error">
          {warning}
        </Alert>
      ))}
    </div>
  )
}

/** Borrador de una receta: se eligen los medicamentos y la posología es estructurada (cantidad, unidad y vía de listas). */
export function PrescriptionForm({
  patientId,
  encounterId,
  existing,
  onDone,
  onCancel,
}: {
  patientId: string
  encounterId: string | null
  existing: Prescription | null
  onDone: () => void
  onCancel: () => void
}) {
  const { create, update } = usePrescriptionMutations(patientId)
  const routes = useCatalog('administration_route')
  const dosage = useDosageOptions()
  const context = useDoseContext(patientId).data
  const [lines, setLines] = useState<Line[]>(() => (existing === null ? [] : fromExisting(existing)))
  const [instructions, setInstructions] = useState(existing?.instructions ?? '')
  const [picking, setPicking] = useState(existing === null)
  const mutation = existing === null ? create : update
  const message = formMessage(mutation.error)
  const valid = lines.length > 0 && lines.every(lineIsValid)

  const unitOptions = [
    ...(dosage.data?.dose_units_per_kg ?? []).map((code) => ({ value: code, label: doseUnitLabel(code) })),
    ...(dosage.data?.dose_units ?? []).map((code) => ({ value: code, label: doseUnitLabel(code) })),
  ]
  const routeOptions = (routes.data ?? []).map((route) => ({ value: route.code, label: route.name }))
  const setLine = (key: string, patch: Partial<Line>) => setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || mutation.isPending) return
    const body = { instructions: instructions.trim() === '' ? null : instructions.trim(), items: lines.map(toInput) }
    if (existing === null) create.mutate({ encounterId, ...body }, { onSuccess: onDone })
    else update.mutate({ id: existing.id, lockVersion: existing.lock_version, ...body }, { onSuccess: onDone })
  }

  return (
    <form aria-label="Receta" onSubmit={submit} className="flex w-[min(94vw,46rem)] flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">{existing === null ? 'Nueva receta' : 'Editar receta'}</h2>
      {message && <Alert tone="error">{message}</Alert>}

      <ul className="flex flex-col gap-gutter-md">
        {lines.map((line) => (
          <li key={line.key} className="flex flex-col gap-gutter-sm rounded-md bg-surface-container-low p-gutter-md">
            <div className="flex items-start justify-between gap-gutter-sm">
              <div className="flex flex-col">
                <span className="font-title text-title-md text-on-surface">{line.medication.name}</span>
                <span className="font-label text-label-md text-on-surface-variant">{[line.medication.active_ingredient, line.medication.concentration].filter(Boolean).join(' · ')}</span>
              </div>
              <Button variant="danger-ghost" size="sm" aria-label={`Quitar ${line.medication.name}`} onClick={() => setLines((current) => current.filter((row) => row.key !== line.key))}>
                Quitar
              </Button>
            </div>
            <div className="grid gap-gutter-sm sm:grid-cols-[8rem_1fr_1fr]">
              <FormField label="Dosis">{(controlProps) => <Input {...controlProps} inputMode="decimal" value={line.dose_amount} onChange={(event) => setLine(line.key, { dose_amount: event.target.value })} />}</FormField>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-on-surface">Unidad</span>
                <Select aria-label={`Unidad de ${line.medication.name}`} options={unitOptions} value={line.dose_unit} placeholder="Elige la unidad" onChange={(next) => setLine(line.key, { dose_unit: next })} />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-on-surface">Vía</span>
                <Select aria-label={`Vía de ${line.medication.name}`} options={routeOptions} value={line.route} placeholder="Elige la vía" onChange={(next) => setLine(line.key, { route: next })} />
              </div>
            </div>
            <div className="grid gap-gutter-sm sm:grid-cols-2">
              <FormField label="Cada cuántas horas">{(controlProps) => <Input {...controlProps} inputMode="numeric" value={line.frequency_hours} onChange={(event) => setLine(line.key, { frequency_hours: event.target.value })} />}</FormField>
              <FormField label="Por cuántos días">{(controlProps) => <Input {...controlProps} inputMode="numeric" value={line.duration_days} onChange={(event) => setLine(line.key, { duration_days: event.target.value })} />}</FormField>
            </div>
            <DoseHelp line={line} context={context} />
            <FormField label="Indicación para el tutor" hint="Opcional. Por ejemplo: con comida.">
              {(controlProps) => <Input {...controlProps} maxLength={300} value={line.instructions} onChange={(event) => setLine(line.key, { instructions: event.target.value })} />}
            </FormField>
          </li>
        ))}
      </ul>

      {picking ? (
        <MedicationPicker
          taken={new Set(lines.map((line) => line.medication.id))}
          onClose={() => setPicking(false)}
          onPick={(medication) => {
            setLines((current) => [...current, { key: newKey(), medication, dose_amount: '', dose_unit: '', route: '', frequency_hours: '', duration_days: '', instructions: '' }])
            setPicking(false)
          }}
        />
      ) : (
        <div>
          <Button variant="secondary" onClick={() => setPicking(true)}>
            <Icon name="add" /> Agregar medicamento
          </Button>
        </div>
      )}

      <FormField label="Indicaciones generales" hint="Opcional. Cuidados, dieta o cuándo volver.">
        {(controlProps) => <Textarea {...controlProps} rows={3} maxLength={1000} value={instructions} onChange={(event) => setInstructions(event.target.value)} />}
      </FormField>
      {context?.weight_stale && <Alert tone="info">El último peso del paciente es antiguo. Conviene pesarlo de nuevo antes de calcular.</Alert>}
      <p className="font-body text-body-md text-on-surface-variant">El peso del paciente se toma al guardar y de nuevo al emitir. Las dosis por kilo se calculan con él.</p>
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || mutation.isPending}>
          Guardar borrador
        </Button>
      </div>
    </form>
  )
}
