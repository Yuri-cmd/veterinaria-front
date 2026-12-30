import { useState } from 'react'
import { useCatalog, type CatalogOption } from '../../../shared/catalogs'
import { Badge, Button, CheckboxField, FormField, Input, Modal, Select, Spinner } from '../../../shared/ui'
import { useClinicalFormMutations, useClinicalForms, useEncounterKinds, type ClinicalForm, type ClinicalFormInput, type FieldDefinition } from '../clinicalFormsApi'
import { FormShell } from './FacilityForms'

const TYPES = [
  { value: 'text', label: 'Texto' },
  { value: 'number', label: 'Número' },
  { value: 'choice', label: 'Lista de opciones' },
  { value: 'yesno', label: 'Sí o no' },
]

interface Row {
  key?: string
  label: string
  type: FieldDefinition['type']
  unit: string
  options: string
  required: boolean
}

const emptyRow = (): Row => ({ label: '', type: 'text', unit: '', options: '', required: false })
const splitOptions = (text: string) => [...new Set(text.split(',').map((option) => option.trim()).filter(Boolean))]
const toggle = (list: string[], value: string, on: boolean) => (on ? [...list, value] : list.filter((item) => item !== value))

interface EditorProps {
  form?: ClinicalForm
  species: CatalogOption[]
  specialties: CatalogOption[]
  kinds: Record<string, string>
  pending: boolean
  error: unknown
  onSubmit: (input: ClinicalFormInput) => void
  onCancel: () => void
}

function Editor({ form, species, specialties, kinds, pending, error, onSubmit, onCancel }: EditorProps) {
  const [name, setName] = useState(form?.name ?? '')
  const [forSpecies, setForSpecies] = useState<string[]>(form?.species ?? [])
  const [forKinds, setForKinds] = useState<string[]>(form?.kinds ?? [])
  const [specialty, setSpecialty] = useState(form?.specialty_code ?? '')
  const [active, setActive] = useState(form?.is_active ?? true)
  const [rows, setRows] = useState<Row[]>(() =>
    form ? form.fields.map((field) => ({ key: field.key, label: field.label, type: field.type, unit: field.unit ?? '', options: field.options.join(', '), required: field.required })) : [emptyRow()],
  )
  const change = (index: number, part: Partial<Row>) => setRows((current) => current.map((row, i) => (i === index ? { ...row, ...part } : row)))
  const valid = name.trim().length >= 3 && rows.length > 0 && rows.every((row) => row.label.trim().length >= 2 && (row.type !== 'choice' || splitOptions(row.options).length >= 2))

  return (
    <FormShell
      title={form ? `Editar ${form.name}` : 'Nuevo formulario'}
      error={error}
      pending={pending}
      valid={valid}
      onCancel={onCancel}
      onSubmit={() =>
        onSubmit({
          name: name.trim(),
          species: forSpecies,
          kinds: forKinds,
          specialty_code: specialty || null,
          fields: rows.map((row) => ({
            ...(row.key ? { key: row.key } : {}),
            label: row.label.trim(),
            type: row.type,
            unit: row.type === 'number' ? row.unit.trim() || null : null,
            options: row.type === 'choice' ? splitOptions(row.options) : [],
            required: row.required,
          })),
          ...(form ? { is_active: active } : {}),
        })
      }
    >
      <div className="flex flex-col gap-gutter-md sm:col-span-2">
        <FormField label="Nombre del formulario" hint="Aparece como título en la consulta.">
          {(controlProps) => <Input {...controlProps} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />}
        </FormField>

        <fieldset className="flex flex-wrap gap-gutter-md">
          <legend className="mb-gutter-xs font-label text-label-lg text-on-surface">Especies (si no marcas ninguna, todas)</legend>
          {species.map((option) => (
            <CheckboxField key={option.code} label={option.name} checked={forSpecies.includes(option.code)} onChange={(event) => setForSpecies(toggle(forSpecies, option.code, event.target.checked))} />
          ))}
        </fieldset>
        <fieldset className="flex flex-wrap gap-gutter-md">
          <legend className="mb-gutter-xs font-label text-label-lg text-on-surface">Tipos de consulta (si no marcas ninguno, todos)</legend>
          {Object.entries(kinds).map(([code, label]) => (
            <CheckboxField key={code} label={label} checked={forKinds.includes(code)} onChange={(event) => setForKinds(toggle(forKinds, code, event.target.checked))} />
          ))}
        </fieldset>
        <FormField label="Solo si atiende alguien con esta especialidad">
          {(controlProps) => (
            <Select {...controlProps} value={specialty} onChange={setSpecialty} options={[{ value: '', label: 'Cualquier profesional' }, ...specialties.map((option) => ({ value: option.code, label: option.name }))]} />
          )}
        </FormField>

        {rows.map((row, index) => (
          <fieldset key={index} className="grid items-start gap-gutter-sm rounded-lg border border-outline-variant p-gutter-sm sm:grid-cols-2">
            <legend className="px-gutter-xs font-label text-label-lg text-on-surface">Campo {index + 1}</legend>
            <FormField label="Qué se pregunta">
              {(controlProps) => <Input {...controlProps} maxLength={80} value={row.label} onChange={(event) => change(index, { label: event.target.value })} />}
            </FormField>
            <FormField label="Cómo se responde">
              {(controlProps) => <Select {...controlProps} value={row.type} onChange={(value) => change(index, { type: value as Row['type'] })} options={TYPES} />}
            </FormField>
            {row.type === 'number' && (
              <FormField label="Unidad (opcional)" hint="Por ejemplo: cm.">
                {(controlProps) => <Input {...controlProps} maxLength={20} value={row.unit} onChange={(event) => change(index, { unit: event.target.value })} />}
              </FormField>
            )}
            {row.type === 'choice' && (
              <FormField label="Opciones" hint="Al menos dos, separadas por comas.">
                {(controlProps) => <Input {...controlProps} value={row.options} onChange={(event) => change(index, { options: event.target.value })} />}
              </FormField>
            )}
            <div className="flex items-center justify-between gap-gutter-sm sm:col-span-2">
              <CheckboxField label="Obligatorio para cerrar la consulta" checked={row.required} onChange={(event) => change(index, { required: event.target.checked })} />
              {rows.length > 1 && (
                <Button variant="danger-ghost" size="sm" aria-label={`Quitar campo ${index + 1}`} onClick={() => setRows((current) => current.filter((_, i) => i !== index))}>
                  Quitar
                </Button>
              )}
            </div>
          </fieldset>
        ))}
        <div>
          <Button variant="secondary" onClick={() => setRows((current) => [...current, emptyRow()])}>
            + Agregar campo
          </Button>
        </div>
        {form && <CheckboxField label="En uso" checked={active} onChange={(event) => setActive(event.target.checked)} />}
      </div>
    </FormShell>
  )
}

/** Campos que la clínica pide en la consulta, además del examen básico. El sistema no trae ninguno. */
export function ClinicalFormsPanel() {
  const forms = useClinicalForms()
  const species = useCatalog('species').data ?? []
  const specialties = useCatalog('specialty').data ?? []
  const kinds = useEncounterKinds().data ?? {}
  const mutations = useClinicalFormMutations()
  const [editing, setEditing] = useState<{ form?: ClinicalForm } | null>(null)

  const open = (form?: ClinicalForm) => {
    mutations.create.reset()
    mutations.update.reset()
    setEditing({ form })
  }
  const close = () => setEditing(null)
  const scope = (form: ClinicalForm) =>
    [
      form.species.map((code) => species.find((option) => option.code === code)?.name ?? code).join(', ') || 'Todas las especies',
      form.kinds.map((code) => kinds[code] ?? code).join(', ') || 'todas las consultas',
      ...(form.specialty_code ? [specialties.find((option) => option.code === form.specialty_code)?.name ?? form.specialty_code] : []),
    ].join(' · ')

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <p className="max-w-2xl font-body text-body-md text-on-surface-variant">
          Campos propios de tu clínica que aparecen en la consulta, debajo del examen físico.
        </p>
        <Button onClick={() => open()}>+ Nuevo formulario</Button>
      </header>

      {editing && (
        <Modal label={editing.form ? `Editar ${editing.form.name}` : 'Nuevo formulario'} onClose={close}>
          <Editor
            form={editing.form}
            species={species}
            specialties={specialties}
            kinds={kinds}
            pending={mutations.create.isPending || mutations.update.isPending}
            error={editing.form ? mutations.update.error : mutations.create.error}
            onCancel={close}
            onSubmit={(input) => {
              const done = { onSuccess: close }
              if (editing.form) mutations.update.mutate({ id: editing.form.id, input }, done)
              else mutations.create.mutate(input, done)
            }}
          />
        </Modal>
      )}

      {forms.isPending ? (
        <Spinner />
      ) : (forms.data ?? []).length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Todavía no hay formularios: la consulta muestra solo los campos básicos.</p>
      ) : (
        <ul className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-lowest">
          {(forms.data ?? []).map((form) => (
            <li key={form.id} className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm font-body text-body-md">
              <span className="flex flex-col">
                <strong className="text-on-surface">{form.name}</strong>
                <span className="text-on-surface-variant">{scope(form)}</span>
                <span className="text-on-surface-variant">{form.fields.map((field) => field.label).join(', ')}</span>
              </span>
              <span className="flex items-center gap-gutter-sm">
                <Badge tone={form.is_active ? 'success' : 'neutral'}>{form.is_active ? 'En uso' : 'Desactivado'}</Badge>
                <Button variant="ghost" size="sm" aria-label={`Editar ${form.name}`} onClick={() => open(form)}>
                  Editar
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
