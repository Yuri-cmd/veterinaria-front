import { useState } from 'react'
import { useCatalog, type CatalogOption } from '../../../shared/catalogs'
import { Badge, Button, CheckboxField, FormField, Input, Modal, Select, Spinner } from '../../../shared/ui'
import {
  useDiagnosisCatalog,
  useDiagnosisMutations,
  useDiagnosisOptions,
  type CatalogDiagnosis,
  type DiagnosisInput,
  type DiagnosisOptions,
} from '../diagnosesApi'
import { fieldErrors } from '../errors'
import { FormShell } from './FacilityForms'

interface FormProps {
  diagnosis?: CatalogDiagnosis
  /** Los demás diagnósticos activos, para sustituir a uno que se deja de usar. */
  others: CatalogDiagnosis[]
  options: DiagnosisOptions | undefined
  species: CatalogOption[]
  pending: boolean
  error: unknown
  onSubmit: (input: DiagnosisInput) => void
  onCancel: () => void
}

function DiagnosisForm({ diagnosis, others, options, species, pending, error, onSubmit, onCancel }: FormProps) {
  const [name, setName] = useState(diagnosis?.name ?? '')
  const [synonyms, setSynonyms] = useState(diagnosis?.synonyms.join(', ') ?? '')
  const [classification, setClassification] = useState(diagnosis?.classification ?? '')
  const [risk, setRisk] = useState(diagnosis?.risk ?? 'low')
  const [applies, setApplies] = useState<string[]>(diagnosis?.species ?? [])
  const [zoonotic, setZoonotic] = useState(diagnosis?.is_zoonotic ?? false)
  const [active, setActive] = useState(diagnosis?.is_active ?? true)
  const [replacement, setReplacement] = useState(diagnosis?.replaced_by ?? '')
  const errors = fieldErrors(error)
  const valid = name.trim().length >= 3 && classification !== ''

  return (
    <FormShell
      title={diagnosis ? `Editar ${diagnosis.name}` : 'Nuevo diagnóstico'}
      error={error}
      pending={pending}
      valid={valid}
      onCancel={onCancel}
      onSubmit={() =>
        onSubmit({
          name: name.trim(),
          synonyms: synonyms.split(',').map((item) => item.trim()).filter(Boolean),
          classification,
          risk,
          species: applies,
          is_zoonotic: zoonotic,
          ...(diagnosis ? { is_active: active, replaced_by: active || replacement === '' ? null : replacement } : {}),
        })
      }
    >
      <FormField label="Nombre" error={errors.name}>
        {(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}
      </FormField>
      <FormField label="Otros nombres (opcional)" hint="Separados por comas. Sirven para encontrarlo al buscar." error={errors.synonyms}>
        {(controlProps) => <Input {...controlProps} value={synonyms} onChange={(event) => setSynonyms(event.target.value)} />}
      </FormField>
      <FormField label="Clasificación" error={errors.classification}>
        {(controlProps) => (
          <Select {...controlProps} value={classification} onChange={setClassification} options={[{ value: '', label: 'Elige la clasificación' }, ...(options?.classifications ?? [])]} />
        )}
      </FormField>
      <FormField label="Riesgo" error={errors.risk}>
        {(controlProps) => <Select {...controlProps} value={risk} onChange={setRisk} options={options?.risks ?? []} />}
      </FormField>
      <fieldset className="flex flex-col gap-gutter-xs sm:col-span-2">
        <legend className="font-label text-label-lg text-on-surface">Especies a las que aplica</legend>
        <p className="font-body text-body-md text-on-surface-variant">Si no marcas ninguna, se ofrece en todas.</p>
        <div className="flex flex-wrap gap-gutter-md">
          {species.map((option) => (
            <CheckboxField
              key={option.code}
              label={option.name}
              checked={applies.includes(option.code)}
              onChange={(event) => setApplies((current) => (event.target.checked ? [...current, option.code] : current.filter((code) => code !== option.code)))}
            />
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-gutter-sm sm:col-span-2">
        <CheckboxField label="Puede contagiar a las personas (zoonosis)" checked={zoonotic} onChange={(event) => setZoonotic(event.target.checked)} />
        {diagnosis && <CheckboxField label="Disponible para anotar en las consultas" checked={active} onChange={(event) => setActive(event.target.checked)} />}
      </div>
      {diagnosis && !active && (
        <FormField label="Sustituido por (opcional)" hint="Si otro diagnóstico ocupa su lugar." error={errors.replaced_by}>
          {(controlProps) => (
            <Select {...controlProps} value={replacement} onChange={setReplacement} options={[{ value: '', label: 'Ninguno' }, ...others.map((row) => ({ value: row.id, label: row.name }))]} />
          )}
        </FormField>
      )}
    </FormShell>
  )
}

/** Catálogo de diagnósticos de la clínica: lo que se puede anotar en una consulta. */
export function DiagnosesPanel() {
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<{ diagnosis?: CatalogDiagnosis } | null>(null)
  const diagnoses = useDiagnosisCatalog(search.trim())
  const every = useDiagnosisCatalog('')
  const options = useDiagnosisOptions()
  const species = useCatalog('species').data ?? []
  const mutations = useDiagnosisMutations()

  const open = (diagnosis?: CatalogDiagnosis) => {
    mutations.create.reset()
    mutations.update.reset()
    setEditing({ diagnosis })
  }
  const close = () => setEditing(null)
  const speciesText = (row: CatalogDiagnosis) =>
    row.species.length === 0 ? 'Todas' : row.species.map((code) => species.find((option) => option.code === code)?.name ?? code).join(', ')
  const nameOf = (id: string) => every.data?.find((row) => row.id === id)?.name

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <p className="font-body text-body-md text-on-surface-variant">Lo que se puede anotar en una consulta.</p>
        <Button onClick={() => open()}>+ Nuevo diagnóstico</Button>
      </header>

      <Input aria-label="Buscar diagnóstico" type="search" placeholder="Buscar por nombre u otro nombre" value={search} onChange={(event) => setSearch(event.target.value)} />

      {editing && (
        <Modal label={editing.diagnosis ? `Editar ${editing.diagnosis.name}` : 'Nuevo diagnóstico'} onClose={close}>
          <DiagnosisForm
            diagnosis={editing.diagnosis}
            others={(every.data ?? []).filter((row) => row.is_active && row.id !== editing.diagnosis?.id)}
            options={options.data}
            species={species}
            pending={mutations.create.isPending || mutations.update.isPending}
            error={editing.diagnosis ? mutations.update.error : mutations.create.error}
            onCancel={close}
            onSubmit={(input) => {
              const done = { onSuccess: close }
              if (editing.diagnosis) mutations.update.mutate({ id: editing.diagnosis.id, input }, done)
              else mutations.create.mutate(input, done)
            }}
          />
        </Modal>
      )}

      {diagnoses.isPending ? (
        <Spinner />
      ) : (diagnoses.data ?? []).length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">No hay diagnósticos que coincidan.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
          <table className="w-full text-left font-body text-body-md">
            <caption className="sr-only">Diagnósticos</caption>
            <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm">Diagnóstico</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Clasificación</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Especies</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Estado</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {(diagnoses.data ?? []).map((row) => (
                <tr key={row.id}>
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="block text-on-surface">{row.name}</span>
                    {row.synonyms.length > 0 && <span className="block text-on-surface-variant">{row.synonyms.join(', ')}</span>}
                  </td>
                  <td className="px-gutter-md py-gutter-sm">{row.classification_label}</td>
                  <td className="px-gutter-md py-gutter-sm">{speciesText(row)}</td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="flex flex-wrap items-center gap-gutter-xs">
                      <Badge tone={row.is_active ? 'success' : 'neutral'}>{row.is_active ? 'Activo' : 'Inactivo'}</Badge>
                      {row.is_zoonotic && <Badge tone="warning">Zoonosis</Badge>}
                      {row.risk === 'high' && <Badge tone="danger">Riesgo alto</Badge>}
                    </span>
                    {row.replaced_by && nameOf(row.replaced_by) && <span className="block text-on-surface-variant">Sustituido por {nameOf(row.replaced_by)}</span>}
                  </td>
                  <td className="whitespace-nowrap px-gutter-md py-gutter-xs text-right">
                    <Button variant="ghost" size="sm" aria-label={`Editar ${row.name}`} onClick={() => open(row)}>
                      Editar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="font-label text-label-md text-on-surface-variant">Un diagnóstico nunca se borra: se desactiva y las consultas anteriores lo conservan.</p>
    </div>
  )
}
