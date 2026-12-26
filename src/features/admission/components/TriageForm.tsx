import { useState, type FormEvent } from 'react'
import { fieldErrors } from '../../../shared/api'
import { Alert, Button, CheckboxField, FormField, Input, Select, Textarea } from '../../../shared/ui'
import { admissionMessage, useAdmissionMutations, useScales, type AdmissionDetail, type AdmissionPriority, type TriageInput, type VitalsInput } from '../api'
import { SCALE_LABEL } from '../labels'

interface TriageFormProps {
  admission: AdmissionDetail
  onBack: () => void
  onDone: () => void
}

const SCALE_ORDER = ['consciousness', 'hydration', 'mucous', 'capillary_refill', 'mobility', 'breathing'] as const

const VITALS: { key: keyof VitalsInput; label: string; unit: string; step: string }[] = [
  { key: 'weight_kg', label: 'Peso', unit: 'kg', step: '0.01' },
  { key: 'temperature_c', label: 'Temperatura', unit: '°C', step: '0.1' },
  { key: 'heart_rate', label: 'Frecuencia cardiaca', unit: 'lpm', step: '1' },
  { key: 'respiratory_rate', label: 'Frecuencia respiratoria', unit: 'rpm', step: '1' },
  { key: 'bp_systolic', label: 'Presión sistólica', unit: 'mmHg', step: '1' },
  { key: 'bp_diastolic', label: 'Presión diastólica', unit: 'mmHg', step: '1' },
  { key: 'spo2', label: 'Saturación', unit: '%', step: '1' },
]

/** Hoja de triaje: signos vitales, lo observado y la prioridad. Describe; no diagnostica. */
export function TriageForm({ admission, onBack, onDone }: TriageFormProps) {
  const scales = useScales()
  const { triage } = useAdmissionMutations()
  const [vitals, setVitals] = useState<Record<string, string>>({})
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const [pain, setPain] = useState('')
  const [flags, setFlags] = useState<string[]>([])
  const [observation, setObservation] = useState('')
  const [priority, setPriority] = useState<AdmissionPriority>(admission.priority)
  const errors = fieldErrors(triage.error)
  const general = admissionMessage(triage.error)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const numbers: VitalsInput = {}
    for (const { key } of VITALS) {
      const value = vitals[key]
      if (value !== undefined && value.trim() !== '') numbers[key] = Number(value)
    }
    const input: TriageInput = {
      ...Object.fromEntries(Object.entries(chosen).filter(([, value]) => value !== '')),
      pain: pain.trim() === '' ? undefined : Number(pain),
      flags,
      observation: observation.trim() || undefined,
      priority,
      vitals: Object.keys(numbers).length > 0 ? numbers : undefined,
    }
    triage.mutate({ id: admission.id, input }, { onSuccess: onDone })
  }

  const toggle = (flag: string) => setFlags((current) => (current.includes(flag) ? current.filter((entry) => entry !== flag) : [...current, flag]))

  return (
    <form onSubmit={submit} noValidate aria-label="Hoja de triaje" className="flex flex-col gap-gutter-lg">
      <h3 className="font-title text-title-lg text-on-surface">Hoja de triaje</h3>
      {general && <Alert tone="error">{general}</Alert>}

      <fieldset className="flex flex-col gap-gutter-sm">
        <legend className="mb-gutter-xs font-title text-title-md text-on-surface">Signos vitales</legend>
        <div className="grid gap-gutter-md sm:grid-cols-3">
          {VITALS.map((vital) => (
            <FormField key={vital.key} label={`${vital.label} (${vital.unit})`} error={errors[`vitals.${vital.key}`]}>
              {(control) => (
                <Input {...control} type="number" inputMode="decimal" step={vital.step} value={vitals[vital.key] ?? ''} onChange={(event) => setVitals({ ...vitals, [vital.key]: event.target.value })} />
              )}
            </FormField>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-gutter-sm">
        <legend className="mb-gutter-xs font-title text-title-md text-on-surface">Evaluación inicial</legend>
        <div className="grid gap-gutter-md sm:grid-cols-2">
          {SCALE_ORDER.map((scale) => (
            <FormField key={scale} label={SCALE_LABEL[scale] ?? scale} error={errors[scale]}>
              {(control) => (
                <Select
                  {...control}
                  placeholder="Sin evaluar"
                  value={chosen[scale] ?? ''}
                  onChange={(value) => setChosen({ ...chosen, [scale]: value })}
                  options={[{ value: '', label: 'Sin evaluar' }, ...(scales.data?.scales[scale] ?? [])]}
                />
              )}
            </FormField>
          ))}
          <FormField label="Dolor (0 a 10)" error={errors.pain}>
            {(control) => <Input {...control} type="number" min={0} max={10} step={1} value={pain} onChange={(event) => setPain(event.target.value)} />}
          </FormField>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-gutter-sm">
        <legend className="mb-gutter-xs font-title text-title-md text-on-surface">Signos de alerta</legend>
        <div className="flex flex-wrap gap-x-gutter-lg gap-y-gutter-sm">
          {(scales.data?.flags ?? []).map((flag) => (
            <CheckboxField key={flag.value} label={flag.label} checked={flags.includes(flag.value)} onChange={() => toggle(flag.value)} />
          ))}
        </div>
      </fieldset>

      <FormField label="Observaciones" error={errors.observation}>
        {(control) => <Textarea {...control} rows={3} value={observation} onChange={(event) => setObservation(event.target.value)} />}
      </FormField>
      <FormField label="Prioridad" hint="Cada cambio queda en el historial." error={errors.priority}>
        {(control) => <Select {...control} value={priority} onChange={(value) => setPriority(value as AdmissionPriority)} options={scales.data?.priorities ?? []} />}
      </FormField>

      <div className="flex items-center justify-between gap-gutter-sm">
        <Button variant="secondary" onClick={onBack}>
          Volver
        </Button>
        <Button type="submit" disabled={triage.isPending || scales.isLoading}>
          Guardar triaje
        </Button>
      </div>
    </form>
  )
}
