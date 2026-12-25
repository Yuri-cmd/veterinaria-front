import { useState, type FormEvent } from 'react'
import { Alert, Button, FormField, Input, SegmentedControl, Select, Switch, Textarea } from '../../../shared/ui'
import {
  patientFieldErrors,
  type Allergy,
  type AllergyCategory,
  type AllergyInput,
  type AllergySeverity,
  type BackgroundSource,
  type HistoryInput,
  type HistoryItem,
  type HistoryKind,
} from '../api'
import { ALLERGY_CATEGORY_LABEL, HISTORY_KIND_LABEL, SEVERITY_LABEL, SOURCE_LABEL } from '../labels'

interface FormProps<TItem, TInput> {
  item?: TItem
  /** Quien puede confirmar deja el dato verificado desde aquí; los demás lo dejan «sin confirmar». */
  canConfirm: boolean
  saving: boolean
  error: unknown
  message: string | null
  onSave: (input: TInput, confirm: boolean) => void
  onCancel: () => void
}

const sourceOptions = (Object.keys(SOURCE_LABEL) as BackgroundSource[]).map((value) => ({ value, label: SOURCE_LABEL[value] }))
const severityOptions = (Object.keys(SEVERITY_LABEL) as AllergySeverity[]).map((value) => ({ value, label: SEVERITY_LABEL[value] }))
const orNull = (text: string) => (text.trim() === '' ? null : text.trim())

function VerifySwitch({ checked, onChange, wasConfirmed }: { checked: boolean; onChange: (value: boolean) => void; wasConfirmed: boolean }) {
  return (
    <div className="flex flex-col gap-gutter-xs">
      <div className="flex items-center gap-gutter-sm">
        <Switch aria-label="Ya lo verifiqué" checked={checked} onChange={onChange} />
        <span className="font-body text-body-md text-on-surface">Ya lo verifiqué (queda a mi nombre)</span>
      </div>
      {wasConfirmed && !checked && (
        <p className="font-label text-label-md text-on-surface-variant">Si cambias el contenido, el registro vuelve a quedar sin confirmar.</p>
      )}
    </div>
  )
}

function FormActions({ saving, valid, submitLabel, onCancel }: { saving: boolean; valid: boolean; submitLabel: string; onCancel: () => void }) {
  return (
    <div className="flex flex-wrap justify-between gap-gutter-sm">
      <Button variant="secondary" onClick={onCancel}>Cancelar</Button>
      <Button type="submit" disabled={!valid || saving}>{submitLabel}</Button>
    </div>
  )
}

/** Alta y edición de una alergia: qué sustancia, qué tan grave, qué pasó y de dónde viene el dato. */
export function AllergyForm({ item, canConfirm, saving, error, message, onSave, onCancel }: FormProps<Allergy, AllergyInput>) {
  const [category, setCategory] = useState<AllergyCategory>(item?.category ?? 'drug')
  const [substance, setSubstance] = useState(item?.substance ?? '')
  const [severity, setSeverity] = useState<AllergySeverity>(item?.severity ?? 'moderate')
  const [reaction, setReaction] = useState(item?.reaction ?? '')
  const [source, setSource] = useState<BackgroundSource>(item?.source ?? 'owner')
  const [verified, setVerified] = useState(false)
  const errors = patientFieldErrors(error)
  const valid = substance.trim().length >= 2
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (valid && !saving) onSave({ category, substance: substance.trim(), severity, reaction: orNull(reaction), source }, verified)
  }

  return (
    <form onSubmit={submit} aria-label={item ? 'Editar alergia' : 'Nueva alergia'} className="flex flex-col gap-gutter-md rounded border border-primary bg-surface-container-low p-gutter-md">
      {message && <Alert tone="error">{message}</Alert>}
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        <FormField label="Tipo de alergia" error={errors.category}>
          {(controlProps) => (
            <Select {...controlProps} value={category} onChange={(value) => setCategory(value as AllergyCategory)} options={(Object.keys(ALLERGY_CATEGORY_LABEL) as AllergyCategory[]).map((value) => ({ value, label: ALLERGY_CATEGORY_LABEL[value] }))} />
          )}
        </FormField>
        <FormField
          label={category === 'drug' ? 'Medicamento o principio activo' : 'Sustancia'}
          error={errors.substance}
          hint={category === 'drug' ? 'Ej.: penicilina. Cuando existan las recetas, se avisará al recetarla.' : undefined}
        >
          {(controlProps) => <Input {...controlProps} value={substance} onChange={(event) => setSubstance(event.target.value)} />}
        </FormField>
      </div>
      <div className="flex flex-col gap-gutter-xs">
        <span aria-hidden="true" className="font-label text-label-lg text-on-surface">Gravedad</span>
        <SegmentedControl label="Gravedad" value={severity} onChange={(value) => setSeverity(value as AllergySeverity)} options={severityOptions} />
      </div>
      <FormField label="¿Qué reacción tuvo? (opcional)" error={errors.reaction}>
        {(controlProps) => <Textarea {...controlProps} rows={2} value={reaction} onChange={(event) => setReaction(event.target.value)} />}
      </FormField>
      <FormField label="¿De dónde viene el dato?" error={errors.source}>
        {(controlProps) => <Select {...controlProps} value={source} onChange={(value) => setSource(value as BackgroundSource)} options={sourceOptions} />}
      </FormField>
      {canConfirm && <VerifySwitch checked={verified} onChange={setVerified} wasConfirmed={item?.confirmed_at != null} />}
      <FormActions saving={saving} valid={valid} submitLabel={item ? 'Guardar cambios' : 'Guardar alergia'} onCancel={onCancel} />
    </form>
  )
}

/** Alta y edición de un antecedente: de qué se trata, cuándo y de dónde viene el dato. */
export function HistoryForm({ item, canConfirm, saving, error, message, onSave, onCancel }: FormProps<HistoryItem, HistoryInput>) {
  const [kind, setKind] = useState<HistoryKind>(item?.kind ?? 'medical')
  const [title, setTitle] = useState(item?.title ?? '')
  const [occurredOn, setOccurredOn] = useState(item?.occurred_on ?? '')
  const [detail, setDetail] = useState(item?.detail ?? '')
  const [source, setSource] = useState<BackgroundSource>(item?.source ?? 'owner')
  const [verified, setVerified] = useState(false)
  const errors = patientFieldErrors(error)
  const valid = title.trim().length >= 3
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (valid && !saving) onSave({ kind, title: title.trim(), detail: orNull(detail), occurred_on: occurredOn === '' ? null : occurredOn, source }, verified)
  }

  return (
    <form onSubmit={submit} aria-label={item ? 'Editar antecedente' : 'Nuevo antecedente'} className="flex flex-col gap-gutter-md rounded border border-primary bg-surface-container-low p-gutter-md">
      {message && <Alert tone="error">{message}</Alert>}
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        <FormField label="Tipo de antecedente" error={errors.kind}>
          {(controlProps) => (
            <Select {...controlProps} value={kind} onChange={(value) => setKind(value as HistoryKind)} options={(Object.keys(HISTORY_KIND_LABEL) as HistoryKind[]).map((value) => ({ value, label: HISTORY_KIND_LABEL[value] }))} />
          )}
        </FormField>
        <FormField label="Fecha aproximada (opcional)" error={errors.occurred_on}>
          {(controlProps) => <Input {...controlProps} type="date" value={occurredOn} onChange={(event) => setOccurredOn(event.target.value)} />}
        </FormField>
      </div>
      <FormField label="¿De qué se trata?" error={errors.title} hint="Ej.: cirugía de cadera, otitis recurrente, vómitos con ciertos alimentos.">
        {(controlProps) => <Input {...controlProps} value={title} onChange={(event) => setTitle(event.target.value)} />}
      </FormField>
      <FormField label="Más detalle (opcional)" error={errors.detail}>
        {(controlProps) => <Textarea {...controlProps} value={detail} onChange={(event) => setDetail(event.target.value)} />}
      </FormField>
      <FormField label="¿De dónde viene el dato?" error={errors.source}>
        {(controlProps) => <Select {...controlProps} value={source} onChange={(value) => setSource(value as BackgroundSource)} options={sourceOptions} />}
      </FormField>
      {canConfirm && <VerifySwitch checked={verified} onChange={setVerified} wasConfirmed={item?.confirmed_at != null} />}
      <FormActions saving={saving} valid={valid} submitLabel={item ? 'Guardar cambios' : 'Guardar antecedente'} onCancel={onCancel} />
    </form>
  )
}
