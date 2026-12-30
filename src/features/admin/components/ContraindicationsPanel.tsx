import { useState } from 'react'
import { Alert, Button, FormField, Input, Modal, Select, Spinner } from '../../../shared/ui'
import { useContraindicationMutations, useContraindications, type Contraindication, type ContraindicationInput } from '../contraindicationsApi'
import { fieldErrors } from '../errors'
import { useMedicationCatalog } from '../medicationsApi'
import { FormShell } from './FacilityForms'

interface FormProps {
  rule?: Contraindication
  ingredients: string[]
  pending: boolean
  error: unknown
  onSubmit: (input: ContraindicationInput) => void
  onCancel: () => void
}

function RuleForm({ rule, ingredients, pending, error, onSubmit, onCancel }: FormProps) {
  const [ingredient, setIngredient] = useState(rule?.active_ingredient ?? '')
  const [condition, setCondition] = useState(rule?.condition ?? '')
  const [aliases, setAliases] = useState(rule?.aliases.join(', ') ?? '')
  const [note, setNote] = useState(rule?.note ?? '')
  const errors = fieldErrors(error)
  const options = [...new Set([...ingredients, ...(rule ? [rule.active_ingredient] : [])])].sort((a, b) => a.localeCompare(b, 'es'))

  return (
    <FormShell
      title={rule ? 'Editar contraindicación' : 'Nueva contraindicación'}
      error={error}
      pending={pending}
      valid={ingredient !== '' && condition.trim().length >= 3}
      onCancel={onCancel}
      onSubmit={() =>
        onSubmit({
          active_ingredient: ingredient,
          condition: condition.trim(),
          aliases: aliases.split(',').map((alias) => alias.trim()).filter(Boolean),
          note: note.trim() || null,
        })
      }
    >
      <FormField label="Principio activo" error={errors.active_ingredient}>
        {(controlProps) => (
          <Select {...controlProps} value={ingredient} onChange={setIngredient} options={[{ value: '', label: 'Elige el principio activo' }, ...options.map((name) => ({ value: name, label: name }))]} />
        )}
      </FormField>
      <FormField label="Condición del paciente" hint="Por ejemplo: insuficiencia renal." error={errors.condition}>
        {(controlProps) => <Input {...controlProps} value={condition} onChange={(event) => setCondition(event.target.value)} />}
      </FormField>
      <FormField label="Otros nombres (opcional)" hint="Separados por comas. Por ejemplo: enfermedad renal, falla renal." error={errors.aliases}>
        {(controlProps) => <Input {...controlProps} value={aliases} onChange={(event) => setAliases(event.target.value)} />}
      </FormField>
      <FormField label="Indicación para quien receta (opcional)" error={errors.note}>
        {(controlProps) => <Input {...controlProps} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />}
      </FormField>
    </FormShell>
  )
}

type Editing = { kind: 'form'; rule?: Contraindication } | { kind: 'remove'; rule: Contraindication }

/** Qué no conviene recetar con cada condición crónica. Las reglas las pone la clínica; el sistema no trae ninguna. */
export function ContraindicationsPanel() {
  const rules = useContraindications()
  const medications = useMedicationCatalog('')
  const mutations = useContraindicationMutations()
  const [editing, setEditing] = useState<Editing | null>(null)

  const open = (next: Editing) => {
    mutations.create.reset()
    mutations.update.reset()
    mutations.remove.reset()
    setEditing(next)
  }
  const close = () => setEditing(null)

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <p className="max-w-2xl font-body text-body-md text-on-surface-variant">
          Si el paciente tiene la condición entre sus antecedentes crónicos o problemas activos, emitir la receta pedirá un motivo.
        </p>
        <Button onClick={() => open({ kind: 'form' })}>+ Nueva contraindicación</Button>
      </header>

      {editing?.kind === 'form' && (
        <Modal label={editing.rule ? 'Editar contraindicación' : 'Nueva contraindicación'} onClose={close}>
          <RuleForm
            rule={editing.rule}
            ingredients={(medications.data ?? []).map((medication) => medication.active_ingredient)}
            pending={mutations.create.isPending || mutations.update.isPending}
            error={editing.rule ? mutations.update.error : mutations.create.error}
            onCancel={close}
            onSubmit={(input) => {
              const done = { onSuccess: close }
              if (editing.rule) mutations.update.mutate({ id: editing.rule.id, input }, done)
              else mutations.create.mutate(input, done)
            }}
          />
        </Modal>
      )}
      {editing?.kind === 'remove' && (
        <Modal label="Quitar contraindicación" onClose={close}>
          <div className="flex w-[min(92vw,28rem)] flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
            <h2 className="font-title text-title-lg text-on-surface">Quitar contraindicación</h2>
            <p className="font-body text-body-md text-on-surface">
              Las recetas dejarán de avisar de <strong>{editing.rule.active_ingredient}</strong> con <strong>{editing.rule.condition}</strong>.
            </p>
            {mutations.remove.isError && <Alert tone="error">No se pudo quitar. Inténtalo de nuevo.</Alert>}
            <div className="flex justify-end gap-gutter-sm">
              <Button variant="secondary" onClick={close}>
                Cancelar
              </Button>
              <Button variant="danger" disabled={mutations.remove.isPending} onClick={() => mutations.remove.mutate(editing.rule.id, { onSuccess: close })}>
                Quitar
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {rules.isPending ? (
        <Spinner />
      ) : (rules.data ?? []).length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Todavía no hay contraindicaciones: las recetas solo avisan de alergias, reacciones y dosis.</p>
      ) : (
        <ul className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-lowest">
          {(rules.data ?? []).map((rule) => (
            <li key={rule.id} className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm font-body text-body-md">
              <span className="flex flex-col">
                <span className="text-on-surface">
                  <strong>{rule.active_ingredient}</strong> con {rule.condition}
                </span>
                {rule.aliases.length > 0 && <span className="text-on-surface-variant">También: {rule.aliases.join(', ')}</span>}
                {rule.note && <span className="text-on-surface-variant">{rule.note}</span>}
              </span>
              <span className="whitespace-nowrap">
                <Button variant="ghost" size="sm" aria-label={`Editar ${rule.active_ingredient} con ${rule.condition}`} onClick={() => open({ kind: 'form', rule })}>
                  Editar
                </Button>
                <Button variant="danger-ghost" size="sm" aria-label={`Quitar ${rule.active_ingredient} con ${rule.condition}`} onClick={() => open({ kind: 'remove', rule })}>
                  Quitar
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
