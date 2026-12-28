import { useState, type FormEvent } from 'react'
import { fieldErrors, formMessage } from '../../../shared/api'
import { Alert, Badge, Button, FormField, Icon, Input, Modal } from '../../../shared/ui'
import { useEncounterMutations, type VitalReading, type VitalsInput } from '../api'

const FIELDS = [
  { name: 'weight_kg', label: 'Peso (kg)', mode: 'decimal' },
  { name: 'temperature_c', label: 'Temperatura (°C)', mode: 'decimal' },
  { name: 'heart_rate', label: 'Frecuencia cardiaca (lpm)', mode: 'numeric' },
  { name: 'respiratory_rate', label: 'Frecuencia respiratoria (rpm)', mode: 'numeric' },
  { name: 'bp_systolic', label: 'Presión sistólica (mmHg)', mode: 'numeric' },
  { name: 'bp_diastolic', label: 'Presión diastólica (mmHg)', mode: 'numeric' },
  { name: 'spo2', label: 'Saturación de oxígeno (%)', mode: 'numeric' },
] as const

const when = (iso: string) => new Date(iso).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })

/** Texto corto de una toma: solo lo que se midió, con su unidad. */
function describeVitals(reading: VitalReading): string {
  return [
    reading.weight_kg !== null && `Peso ${reading.weight_kg} kg`,
    reading.temperature_c !== null && `Temp. ${reading.temperature_c} °C`,
    reading.heart_rate !== null && `FC ${reading.heart_rate} lpm`,
    reading.respiratory_rate !== null && `FR ${reading.respiratory_rate} rpm`,
    reading.bp_systolic !== null && `PA ${reading.bp_systolic}/${reading.bp_diastolic ?? '—'} mmHg`,
    reading.spo2 !== null && `SpO₂ ${reading.spo2} %`,
  ]
    .filter(Boolean)
    .join(' · ')
}

function VitalsForm({ encounterId, onDone, onCancel }: { encounterId: string; onDone: () => void; onCancel: () => void }) {
  const { vitals } = useEncounterMutations(encounterId)
  const [values, setValues] = useState<Record<string, string>>({})
  const [note, setNote] = useState('')
  const errors = fieldErrors(vitals.error)
  const message = formMessage(vitals.error)
  const measured = FIELDS.some((field) => (values[field.name] ?? '').trim() !== '')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!measured || vitals.isPending) return
    const input: VitalsInput = {}
    for (const field of FIELDS) {
      const raw = (values[field.name] ?? '').trim().replace(',', '.')
      if (raw !== '') input[field.name] = Number(raw)
    }
    if (note.trim() !== '') input.note = note.trim()
    vitals.mutate(input, { onSuccess: onDone })
  }

  return (
    <form
      aria-label="Registrar signos vitales"
      onSubmit={submit}
      className="flex w-[min(92vw,40rem)] flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg"
    >
      <h2 className="font-title text-title-lg text-on-surface">Registrar signos vitales</h2>
      <p className="font-body text-body-md text-on-surface-variant">Anota solo lo que mediste. El peso también queda en la curva de peso del paciente.</p>
      {message && <Alert tone="error">{message}</Alert>}
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        {FIELDS.map((field) => (
          <FormField key={field.name} label={field.label} error={errors[field.name]}>
            {(controlProps) => (
              <Input
                {...controlProps}
                inputMode={field.mode}
                autoFocus={field.name === 'weight_kg'}
                value={values[field.name] ?? ''}
                onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
              />
            )}
          </FormField>
        ))}
      </div>
      <FormField label="Nota" hint="Opcional. Por ejemplo: «paciente muy agitado»." error={errors.note}>
        {(controlProps) => <Input {...controlProps} value={note} onChange={(event) => setNote(event.target.value)} />}
      </FormField>
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!measured || vitals.isPending}>
          Guardar signos vitales
        </Button>
      </div>
    </form>
  )
}

/** Signos vitales de la atención: los del triaje y los de la consulta, con un «+» para tomar otros. */
export function VitalsPanel({ encounterId, readings, readOnly }: { encounterId: string; readings: VitalReading[]; readOnly: boolean }) {
  const [open, setOpen] = useState(false)

  return (
    <section aria-labelledby="consultation-vitals" className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 id="consultation-vitals" className="font-title text-title-md text-on-surface">
          Signos vitales
        </h2>
        {!readOnly && (
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            <Icon name="add" className="text-[18px]" />
            Registrar signos vitales
          </Button>
        )}
      </div>
      {readings.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Aún no hay signos vitales en esta atención.</p>
      ) : (
        <ul className="flex flex-col gap-gutter-xs font-body text-body-md">
          {readings.map((reading, index) => (
            <li key={reading.id} className={index === 0 ? 'text-on-surface' : 'text-on-surface-variant'}>
              <span className="tabular-nums">{when(reading.measured_at)}</span> · <Badge tone="neutral">{reading.source === 'triaje' ? 'Triaje' : 'Consulta'}</Badge> {describeVitals(reading)}
              {reading.note ? ` · ${reading.note}` : ''}
            </li>
          ))}
        </ul>
      )}
      {open && (
        <Modal label="Registrar signos vitales" onClose={() => setOpen(false)}>
          <VitalsForm encounterId={encounterId} onDone={() => setOpen(false)} onCancel={() => setOpen(false)} />
        </Modal>
      )}
    </section>
  )
}
