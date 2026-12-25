import { useState, type FormEvent } from 'react'
import { useCatalog } from '../../../shared/catalogs'
import { Alert, Button, FormField, Input, Select, SegmentedControl, StepForm, Switch } from '../../../shared/ui'
import { patientFieldErrors, patientMessage, type BirthPrecision, type Patient, type PatientInput } from '../api'
import { OwnerPicker, type ChosenOwner } from './OwnerPicker'

interface PatientFormProps {
  patient?: Patient
  pending: boolean
  error: unknown
  onSubmit: (input: PatientInput) => void
  onCancel: () => void
}

const NONE = ''
const PRECISIONS: { value: BirthPrecision; label: string }[] = [
  { value: 'day', label: 'Fecha exacta' },
  { value: 'month', label: 'Mes y año' },
  { value: 'year', label: 'Solo el año' },
  { value: 'unknown', label: 'No se sabe' },
]

/** Lo que se muestra en el campo de nacimiento según la precisión: fecha, mes (AAAA-MM) o año (AAAA). */
function birthDisplay(date: string | null, precision: BirthPrecision): string {
  if (!date || precision === 'unknown') return ''
  if (precision === 'year') return date.slice(0, 4)
  if (precision === 'month') return date.slice(0, 7)
  return date
}

function birthToDate(value: string, precision: BirthPrecision): string | null {
  if (value === '' || precision === 'unknown') return null
  if (precision === 'year') return /^\d{4}$/.test(value) ? `${value}-01-01` : null
  if (precision === 'month') return /^\d{4}-\d{2}$/.test(value) ? `${value}-01` : null
  return value
}

/** Alta en tres pasos (paciente → nacimiento e identificación → titular) o edición en una página. */
export function PatientForm({ patient, pending, error, onSubmit, onCancel }: PatientFormProps) {
  const [name, setName] = useState(patient?.name ?? '')
  const [species, setSpecies] = useState(patient?.species ?? '')
  const [breed, setBreed] = useState(patient?.breed ?? NONE)
  const [sex, setSex] = useState(patient?.sex ?? NONE)
  const [reproductive, setReproductive] = useState(patient?.reproductive_status ?? NONE)
  const [color, setColor] = useState(patient?.color ?? '')
  const [precision, setPrecision] = useState<BirthPrecision>(patient?.birth_precision ?? 'unknown')
  const [birth, setBirth] = useState(birthDisplay(patient?.birth_date ?? null, patient?.birth_precision ?? 'unknown'))
  const [estimated, setEstimated] = useState(patient?.birth_estimated ?? false)
  const [microchip, setMicrochip] = useState(patient?.microchip ?? '')
  const [tattoo, setTattoo] = useState(patient?.tattoo ?? '')
  const [notes, setNotes] = useState(patient?.notes ?? '')
  const [owners, setOwners] = useState<ChosenOwner[]>(
    patient?.owners.map((owner) => ({ ...owner, full_name: owner.full_name ?? '' })) ?? [],
  )

  const speciesList = useCatalog('species').data ?? []
  const breeds = useCatalog('breed', species || undefined)
  const sexes = useCatalog('sex').data ?? []
  const statuses = useCatalog('reproductive_status').data ?? []
  const errors = patientFieldErrors(error)
  const message = patientMessage(error)

  const detailsValid = name.trim().length >= 2 && species !== ''
  const ownersValid = owners.length > 0

  const input = (): PatientInput => ({
    name: name.trim(),
    species,
    breed: breed === NONE ? null : breed,
    sex: sex === NONE ? null : sex,
    reproductive_status: reproductive === NONE ? null : reproductive,
    birth_date: birthToDate(birth, precision),
    birth_precision: birthToDate(birth, precision) === null ? 'unknown' : precision,
    birth_estimated: estimated,
    color: color.trim() === '' ? null : color.trim(),
    microchip: microchip.trim() === '' ? null : microchip.trim(),
    tattoo: tattoo.trim() === '' ? null : tattoo.trim(),
    notes: notes.trim() === '' ? null : notes.trim(),
    owners: owners.map((owner) => ({
      client_id: owner.client_id,
      is_primary: owner.is_primary,
      relationship: owner.relationship,
      can_pick_up: owner.can_pick_up,
      can_receive_info: owner.can_receive_info,
      can_receive_results: owner.can_receive_results,
      can_authorize_procedures: owner.can_authorize_procedures,
    })),
  })

  const optional = (controlProps: object, value: string, setter: (next: string) => void, list: { code: string; name: string }[], none: string) => (
    <Select {...controlProps} value={value} onChange={setter} options={[{ value: NONE, label: none }, ...list.map((item) => ({ value: item.code, label: item.name }))]} />
  )

  const detailFields = (
    <>
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        <FormField label="Nombre" error={errors.name}>
          {(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}
        </FormField>
        <FormField label="Especie" error={errors.species}>
          {(controlProps) => (
            <Select
              {...controlProps}
              value={species}
              onChange={(value) => {
                setSpecies(value)
                setBreed(NONE)
              }}
              placeholder="Elige una especie"
              options={speciesList.map((item) => ({ value: item.code, label: item.name }))}
            />
          )}
        </FormField>
        <FormField label="Raza (opcional)" error={errors.breed}>
          {(controlProps) => <Select {...controlProps} value={breed} onChange={setBreed} options={[{ value: NONE, label: species === '' ? 'Elige primero la especie' : 'Sin raza definida' }, ...(breeds.data ?? []).map((item) => ({ value: item.code, label: item.name }))]} />}
        </FormField>
        <FormField label="Sexo" error={errors.sex}>
          {(controlProps) => optional(controlProps, sex, setSex, sexes, 'Sin definir')}
        </FormField>
        <FormField label="Estado reproductivo" error={errors.reproductive_status}>
          {(controlProps) => optional(controlProps, reproductive, setReproductive, statuses, 'Sin definir')}
        </FormField>
        <FormField label="Color o señas (opcional)" error={errors.color}>
          {(controlProps) => <Input {...controlProps} value={color} onChange={(event) => setColor(event.target.value)} />}
        </FormField>
      </div>
    </>
  )

  const identityFields = (
    <>
      <SegmentedControl
        label="¿Cuándo nació?"
        value={precision}
        onChange={(value) => {
          setPrecision(value as BirthPrecision)
          setBirth('')
        }}
        options={PRECISIONS}
      />
      {precision !== 'unknown' && (
        <div className="grid items-start gap-gutter-md sm:grid-cols-2">
          <FormField label={precision === 'year' ? 'Año de nacimiento' : precision === 'month' ? 'Mes de nacimiento' : 'Fecha de nacimiento'} error={errors.birth_date}>
            {(controlProps) =>
              precision === 'year' ? (
                <Input {...controlProps} inputMode="numeric" maxLength={4} placeholder="2021" value={birth} onChange={(event) => setBirth(event.target.value)} />
              ) : (
                <Input {...controlProps} type={precision === 'month' ? 'month' : 'date'} value={birth} onChange={(event) => setBirth(event.target.value)} />
              )
            }
          </FormField>
          <label className="flex items-center justify-between gap-gutter-md self-end font-body text-body-md text-on-surface">
            <span>La fecha es aproximada</span>
            <Switch aria-label="La fecha es aproximada" checked={estimated} onChange={setEstimated} />
          </label>
        </div>
      )}
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        <FormField label="Microchip (opcional)" error={errors.microchip} hint="De 9 a 15 dígitos.">
          {(controlProps) => <Input {...controlProps} inputMode="numeric" value={microchip} onChange={(event) => setMicrochip(event.target.value)} />}
        </FormField>
        <FormField label="Tatuaje (opcional)" error={errors.tattoo}>
          {(controlProps) => <Input {...controlProps} value={tattoo} onChange={(event) => setTattoo(event.target.value)} />}
        </FormField>
      </div>
      <FormField label="Notas (opcional)" error={errors.notes}>
        {(controlProps) => <Input {...controlProps} value={notes} onChange={(event) => setNotes(event.target.value)} />}
      </FormField>
    </>
  )

  const ownerFields = <OwnerPicker owners={owners} onChange={setOwners} error={errors.owners ?? errors['owners.0.client_id']} />

  if (!patient) {
    return (
      <StepForm
        title="Nuevo paciente"
        submitLabel="Registrar paciente"
        pending={pending}
        message={message}
        errors={errors}
        onCancel={onCancel}
        onSubmit={() => onSubmit(input())}
        steps={[
          { label: 'Paciente', valid: detailsValid, errorFields: ['name', 'species', 'breed', 'sex', 'reproductive_status', 'color'], content: detailFields },
          { label: 'Nacimiento e identificación', valid: true, errorFields: ['birth_date', 'microchip', 'tattoo', 'notes'], content: identityFields },
          { label: 'Titular', valid: ownersValid, errorFields: ['owners', 'owners.0.client_id'], content: ownerFields },
        ]}
      />
    )
  }

  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        if (detailsValid && ownersValid && !pending) onSubmit(input())
      }}
      aria-label={`Editar a ${patient.name}`}
      className="flex flex-col gap-gutter-lg rounded-lg border border-primary bg-surface-container-lowest p-gutter-md"
    >
      <h3 className="font-title text-title-md text-on-surface">{`Editar a ${patient.name}`}</h3>
      {message && <Alert tone="error">{message}</Alert>}
      {detailFields}
      {identityFields}
      {ownerFields}
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!detailsValid || !ownersValid || pending}>
          Guardar
        </Button>
      </div>
    </form>
  )
}
