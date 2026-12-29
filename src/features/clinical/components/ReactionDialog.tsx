import { useState, type FormEvent } from 'react'
import { formMessage } from '../../../shared/api'
import { usePermissions } from '../../../shared/auth'
import { Alert, Button, CheckboxField, FormField, Input, Select, Textarea } from '../../../shared/ui'
import type { Prescription } from '../prescriptionsApi'
import { useReactionMutations } from '../reactionsApi'

const SEVERITIES = [
  { value: '', label: 'Elige la gravedad' },
  { value: 'mild', label: 'Leve' },
  { value: 'moderate', label: 'Moderada' },
  { value: 'severe', label: 'Grave' },
  { value: 'life_threatening', label: 'Puso en riesgo su vida' },
]

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())

/** Registrar que un medicamento de la receta le hizo daño al paciente. */
export function ReactionDialog({ prescription, onDone, onCancel }: { prescription: Prescription; onDone: () => void; onCancel: () => void }) {
  const { record } = useReactionMutations()
  const canMarkAllergy = usePermissions().can('patients.background.manage')
  const medications = prescription.items.flatMap((item) => (item.medication === null ? [] : [item.medication]))
  const [medication, setMedication] = useState(medications.length === 1 ? medications[0].id : '')
  const [severity, setSeverity] = useState('')
  const [date, setDate] = useState(today)
  const [description, setDescription] = useState('')
  const [allergy, setAllergy] = useState(false)
  const message = formMessage(record.error)
  const valid = medication !== '' && severity !== '' && date !== '' && description.trim().length >= 5

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || record.isPending) return
    record.mutate(
      {
        patient_id: prescription.patient_id,
        medication_id: medication,
        prescription_id: prescription.id,
        severity,
        description: description.trim(),
        occurred_on: date,
        also_allergy: allergy,
      },
      { onSuccess: onDone },
    )
  }

  return (
    <form aria-label="Reacción adversa" onSubmit={submit} className="flex w-[min(94vw,34rem)] flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">Registrar reacción adversa</h2>
      {message && <Alert tone="error">{message}</Alert>}
      <FormField label="Medicamento">
        {(controlProps) => (
          <Select {...controlProps} value={medication} onChange={setMedication} options={[{ value: '', label: 'Elige el medicamento' }, ...medications.map((row) => ({ value: row.id, label: row.name }))]} />
        )}
      </FormField>
      <div className="grid gap-gutter-sm sm:grid-cols-2">
        <FormField label="Gravedad">{(controlProps) => <Select {...controlProps} value={severity} onChange={setSeverity} options={SEVERITIES} />}</FormField>
        <FormField label="Cuándo ocurrió">{(controlProps) => <Input {...controlProps} type="date" max={today()} value={date} onChange={(event) => setDate(event.target.value)} />}</FormField>
      </div>
      <FormField label="Qué le pasó" hint="Por ejemplo: vómitos, ronchas, decaimiento.">
        {(controlProps) => <Textarea {...controlProps} rows={3} maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} />}
      </FormField>
      {canMarkAllergy && <CheckboxField label="Registrarlo también como alergia (pedirá un motivo para volver a recetarlo)" checked={allergy} onChange={(event) => setAllergy(event.target.checked)} />}
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || record.isPending}>
          Guardar
        </Button>
      </div>
    </form>
  )
}
