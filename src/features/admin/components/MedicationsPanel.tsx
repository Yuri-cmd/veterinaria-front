import { useState } from 'react'
import { useCatalog, type CatalogOption } from '../../../shared/catalogs'
import { Badge, Button, CheckboxField, FormField, Input, Modal, Select, Spinner } from '../../../shared/ui'
import { fieldErrors } from '../errors'
import { useMedicationCatalog, useMedicationMutations, type CatalogMedication, type DoseLimit, type MedicationInput } from '../medicationsApi'
import { FormShell } from './FacilityForms'

const UNITS = [
  { value: 'mg_kg', label: 'mg por kilo' },
  { value: 'mcg_kg', label: 'mcg por kilo' },
  { value: 'g_kg', label: 'g por kilo' },
  { value: 'ml_kg', label: 'ml por kilo' },
  { value: 'iu_kg', label: 'UI por kilo' },
]

const FORMS = [
  { value: 'tablet', label: 'Tableta' },
  { value: 'capsule', label: 'Cápsula' },
  { value: 'oral_suspension', label: 'Suspensión oral' },
  { value: 'oral_solution', label: 'Solución oral' },
  { value: 'injectable', label: 'Inyectable' },
  { value: 'topical', label: 'Uso tópico' },
  { value: 'ophthalmic', label: 'Oftálmico' },
  { value: 'otic', label: 'Ótico' },
  { value: 'other', label: 'Otra' },
]
const formLabel = (code: string) => FORMS.find((option) => option.value === code)?.label ?? code

interface FormProps<T> {
  medication?: CatalogMedication
  pending: boolean
  error: unknown
  onSubmit: (input: T) => void
  onCancel: () => void
}

function MedicationForm({ medication, pending, error, onSubmit, onCancel }: FormProps<MedicationInput>) {
  const [name, setName] = useState(medication?.name ?? '')
  const [ingredient, setIngredient] = useState(medication?.active_ingredient ?? '')
  const [form, setForm] = useState(medication?.form ?? '')
  const [concentration, setConcentration] = useState(medication?.concentration ?? '')
  const [presentation, setPresentation] = useState(medication?.presentation ?? '')
  const [controlled, setControlled] = useState(medication?.is_controlled ?? false)
  const [active, setActive] = useState(medication?.is_active ?? true)
  const errors = fieldErrors(error)
  const valid = name.trim().length >= 3 && ingredient.trim().length >= 3 && form !== ''

  return (
    <FormShell
      title={medication ? `Editar ${medication.name}` : 'Nuevo medicamento'}
      error={error}
      pending={pending}
      valid={valid}
      onCancel={onCancel}
      onSubmit={() =>
        onSubmit({
          name: name.trim(),
          active_ingredient: ingredient.trim(),
          form,
          concentration: concentration.trim() || null,
          presentation: presentation.trim() || null,
          is_controlled: controlled,
          ...(medication ? { is_active: active } : {}),
        })
      }
    >
      <FormField label="Nombre" error={errors.name}>
        {(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}
      </FormField>
      <FormField label="Principio activo" hint="Con esto se avisan las alergias." error={errors.active_ingredient}>
        {(controlProps) => <Input {...controlProps} value={ingredient} onChange={(event) => setIngredient(event.target.value)} />}
      </FormField>
      <FormField label="Forma" error={errors.form}>
        {(controlProps) => <Select {...controlProps} value={form} onChange={setForm} options={[{ value: '', label: 'Elige la forma' }, ...FORMS]} />}
      </FormField>
      <FormField label="Concentración (opcional)" hint="Por ejemplo: 250 mg/5 ml." error={errors.concentration}>
        {(controlProps) => <Input {...controlProps} value={concentration} onChange={(event) => setConcentration(event.target.value)} />}
      </FormField>
      <FormField label="Presentación (opcional)" hint="Por ejemplo: frasco de 60 ml." error={errors.presentation}>
        {(controlProps) => <Input {...controlProps} value={presentation} onChange={(event) => setPresentation(event.target.value)} />}
      </FormField>
      <div className="flex flex-col gap-gutter-sm">
        <CheckboxField label="Medicamento controlado" checked={controlled} onChange={(event) => setControlled(event.target.checked)} />
        {medication && <CheckboxField label="Disponible para recetar" checked={active} onChange={(event) => setActive(event.target.checked)} />}
      </div>
    </FormShell>
  )
}

interface LimitRow {
  species: string
  unit: string
  perDose: string
  perDay: string
}

const toNumber = (text: string) => Number(text.trim().replace(',', '.'))

/** Máximos por especie: la clínica los define y la receta avisa cuando se pasan. */
function LimitsForm({ medication, species, pending, error, onSubmit, onCancel }: FormProps<DoseLimit[]> & { medication: CatalogMedication; species: CatalogOption[] }) {
  const [rows, setRows] = useState<LimitRow[]>(() =>
    medication.dose_limits.map((limit) => ({
      species: limit.species,
      unit: limit.unit,
      perDose: String(limit.max_per_dose),
      perDay: limit.max_per_day === null ? '' : String(limit.max_per_day),
    })),
  )
  const change = (index: number, part: Partial<LimitRow>) => setRows((current) => current.map((row, i) => (i === index ? { ...row, ...part } : row)))
  const used = new Set(rows.map((row) => row.species))
  const valid = rows.every(
    (row) => row.species !== '' && toNumber(row.perDose) > 0 && (row.perDay.trim() === '' || toNumber(row.perDay) >= toNumber(row.perDose)),
  )

  return (
    <FormShell
      title={`Dosis máxima de ${medication.name}`}
      error={error}
      pending={pending}
      valid={valid}
      onCancel={onCancel}
      onSubmit={() =>
        onSubmit(
          rows.map((row) => ({
            species: row.species,
            unit: row.unit,
            max_per_dose: toNumber(row.perDose),
            max_per_day: row.perDay.trim() === '' ? null : toNumber(row.perDay),
          })),
        )
      }
    >
      <div className="flex flex-col gap-gutter-md sm:col-span-2">
        <p className="font-body text-body-md text-on-surface-variant">
          Si una receta pasa estos valores, el veterinario ve un aviso antes de emitirla. El máximo por día es opcional.
        </p>
        {rows.length === 0 && <p className="font-body text-body-md text-on-surface">Sin máximos definidos: la receta no avisa por dosis.</p>}
        {rows.map((row, index) => {
          const name = species.find((option) => option.code === row.species)?.name ?? `fila ${index + 1}`

          return (
            <fieldset key={index} className="grid items-start gap-gutter-sm rounded-lg border border-outline-variant p-gutter-sm sm:grid-cols-2">
              <legend className="sr-only">Máximo {name}</legend>
              <FormField label="Especie">
                {(controlProps) => (
                  <Select
                    {...controlProps}
                    value={row.species}
                    onChange={(value) => change(index, { species: value })}
                    options={[
                      { value: '', label: 'Elige la especie' },
                      ...species.filter((option) => option.code === row.species || !used.has(option.code)).map((option) => ({ value: option.code, label: option.name })),
                    ]}
                  />
                )}
              </FormField>
              <FormField label="Medida">
                {(controlProps) => <Select {...controlProps} value={row.unit} onChange={(value) => change(index, { unit: value })} options={UNITS} />}
              </FormField>
              <FormField label="Máximo por toma">
                {(controlProps) => <Input {...controlProps} inputMode="decimal" value={row.perDose} onChange={(event) => change(index, { perDose: event.target.value })} />}
              </FormField>
              <FormField label="Máximo por día (opcional)">
                {(controlProps) => <Input {...controlProps} inputMode="decimal" value={row.perDay} onChange={(event) => change(index, { perDay: event.target.value })} />}
              </FormField>
              <div className="text-right sm:col-span-2">
                <Button variant="ghost" size="sm" aria-label={`Quitar máximo ${name}`} onClick={() => setRows((current) => current.filter((_, i) => i !== index))}>
                  Quitar
                </Button>
              </div>
            </fieldset>
          )
        })}
        <div>
          <Button variant="secondary" onClick={() => setRows((current) => [...current, { species: '', unit: 'mg_kg', perDose: '', perDay: '' }])}>
            + Agregar especie
          </Button>
        </div>
      </div>
    </FormShell>
  )
}

type Editing = { kind: 'medication'; medication?: CatalogMedication } | { kind: 'limits'; medication: CatalogMedication }

/** Catálogo de medicamentos de la clínica: lo que se puede recetar y sus máximos por especie. */
export function MedicationsPanel() {
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Editing | null>(null)
  const medications = useMedicationCatalog(search.trim())
  const species = useCatalog('species').data ?? []
  const mutations = useMedicationMutations()

  const open = (next: Editing) => {
    mutations.create.reset()
    mutations.update.reset()
    mutations.limits.reset()
    setEditing(next)
  }
  const close = () => setEditing(null)
  const limitText = (medication: CatalogMedication) =>
    medication.dose_limits.map((limit) => species.find((option) => option.code === limit.species)?.name ?? limit.species).join(', ')

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <p className="font-body text-body-md text-on-surface-variant">Lo que se puede recetar, y la dosis máxima de cada especie.</p>
        <Button onClick={() => open({ kind: 'medication' })}>+ Nuevo medicamento</Button>
      </header>

      <Input aria-label="Buscar medicamento" type="search" placeholder="Buscar por nombre o principio activo" value={search} onChange={(event) => setSearch(event.target.value)} />

      {editing?.kind === 'medication' && (
        <Modal label={editing.medication ? `Editar ${editing.medication.name}` : 'Nuevo medicamento'} onClose={close}>
          <MedicationForm
            medication={editing.medication}
            pending={mutations.create.isPending || mutations.update.isPending}
            error={editing.medication ? mutations.update.error : mutations.create.error}
            onCancel={close}
            onSubmit={(input) => {
              const done = { onSuccess: close }
              if (editing.medication) mutations.update.mutate({ id: editing.medication.id, input }, done)
              else mutations.create.mutate(input, done)
            }}
          />
        </Modal>
      )}
      {editing?.kind === 'limits' && (
        <Modal label={`Dosis máxima de ${editing.medication.name}`} onClose={close}>
          <LimitsForm
            medication={editing.medication}
            species={species}
            pending={mutations.limits.isPending}
            error={mutations.limits.error}
            onCancel={close}
            onSubmit={(limits) => mutations.limits.mutate({ id: editing.medication.id, limits }, { onSuccess: close })}
          />
        </Modal>
      )}

      {medications.isPending ? (
        <Spinner />
      ) : (medications.data ?? []).length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">No hay medicamentos que coincidan.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
          <table className="w-full text-left font-body text-body-md">
            <caption className="sr-only">Medicamentos</caption>
            <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm">Medicamento</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Forma</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Dosis máxima</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Estado</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {(medications.data ?? []).map((medication) => (
                <tr key={medication.id}>
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="block text-on-surface">{medication.name}</span>
                    <span className="block text-on-surface-variant">{medication.active_ingredient}</span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">{[formLabel(medication.form), medication.concentration].filter(Boolean).join(' · ')}</td>
                  <td className="px-gutter-md py-gutter-sm">{limitText(medication) || <span className="text-on-surface-variant">Sin definir</span>}</td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="flex flex-wrap gap-gutter-xs">
                      <Badge tone={medication.is_active ? 'success' : 'neutral'}>{medication.is_active ? 'Activo' : 'Inactivo'}</Badge>
                      {medication.is_controlled && <Badge tone="warning">Controlado</Badge>}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-gutter-md py-gutter-xs text-right">
                    <Button variant="ghost" size="sm" aria-label={`Dosis máxima de ${medication.name}`} onClick={() => open({ kind: 'limits', medication })}>
                      Dosis
                    </Button>
                    <Button variant="ghost" size="sm" aria-label={`Editar ${medication.name}`} onClick={() => open({ kind: 'medication', medication })}>
                      Editar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="font-label text-label-md text-on-surface-variant">Un medicamento inactivo deja de ofrecerse al recetar; las recetas anteriores se conservan.</p>
    </div>
  )
}
