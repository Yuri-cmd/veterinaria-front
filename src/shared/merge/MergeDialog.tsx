import { useState, type FormEvent } from 'react'
import { fieldErrors } from '../api'
import { Alert, Button, FormField, IconInput, SegmentedControl, Textarea } from '../ui'
import { mergeMessage, useMergeMutations, type MergeEntity } from './api'

export interface MergeCandidate {
  id: string
  title: string
  subtitle: string
}

interface MergeDialogProps {
  entity: MergeEntity
  /** El registro desde el que se abre la fusión. */
  current: MergeCandidate
  /** Qué registro se conserva al abrir: el actual, o el otro (p. ej. un paciente provisional se funde en el expediente real). */
  defaultKeep?: 'current' | 'other'
  /** Búsqueda del otro registro: cada pantalla aporta la suya (clientes o pacientes). */
  useSearch: (text: string) => { data?: MergeCandidate[]; isFetching: boolean }
  onClose: () => void
}

const COPY: Record<MergeEntity, { noun: string; plural: string; effects: string }> = {
  client: {
    noun: 'cliente',
    plural: 'clientes',
    effects: 'Sus pacientes, citas, admisiones, contactos y direcciones pasan a la ficha que se conserva.',
  },
  patient: {
    noun: 'paciente',
    plural: 'pacientes',
    effects: 'Sus citas, admisiones, signos vitales, pesos, antecedentes, alergias, avisos y titulares pasan al expediente que se conserva.',
  },
}

/** Fusión de dos registros duplicados en dos pasos: elegir al otro, y confirmar cuál se conserva con su motivo. Se puede deshacer. */
export function MergeDialog({ entity, current, defaultKeep = 'current', useSearch, onClose }: MergeDialogProps) {
  const copy = COPY[entity]
  const { merge } = useMergeMutations()
  const [search, setSearch] = useState('')
  const [other, setOther] = useState<MergeCandidate | null>(null)
  const [keep, setKeep] = useState<'current' | 'other'>(defaultKeep)
  const [reason, setReason] = useState('')
  const lookup = useSearch(search)
  const errors = fieldErrors(merge.error)
  const general = mergeMessage(merge.error)
  const candidates = (lookup.data ?? []).filter((option) => option.id !== current.id)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!other) return
    const survivor = keep === 'current' ? current : other
    const source = keep === 'current' ? other : current
    merge.mutate({ entity, survivorId: survivor.id, sourceId: source.id, reason: reason.trim() }, { onSuccess: onClose })
  }

  const kept = other && (keep === 'current' ? current : other)
  const merged = other && (keep === 'current' ? other : current)

  return (
    <div className="flex w-full max-w-2xl flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl">
      <header className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-md text-on-surface">Fusionar {copy.plural}</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Úsalo cuando el mismo {copy.noun} quedó registrado dos veces. No se borra nada y se puede deshacer.
        </p>
      </header>

      {!other ? (
        <div className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-on-surface">
            Fusionar <strong>{current.title}</strong> con…
          </p>
          <FormField label={`Busca al otro ${copy.noun}`}>
            {(control) => <IconInput {...control} icon="search" type="search" placeholder="Nombre, documento o código" value={search} onChange={(event) => setSearch(event.target.value)} />}
          </FormField>
          {search.trim().length >= 2 && candidates.length === 0 && !lookup.isFetching && <p className="font-body text-body-md text-on-surface-variant">No encontramos a nadie más con ese dato.</p>}
          <ul className="flex flex-col divide-y divide-outline-variant rounded-md border border-outline-variant empty:hidden">
            {candidates.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  onClick={() => setOther(option)}
                  className="flex w-full flex-col items-start px-gutter-md py-gutter-sm text-left hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="font-title text-title-md text-on-surface">{option.title}</span>
                  <span className="font-body text-body-md text-on-surface-variant">{option.subtitle}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex justify-start">
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-gutter-md">
          <SegmentedControl
            label="Cuál se conserva"
            value={keep}
            onChange={(value) => setKeep(value as 'current' | 'other')}
            options={[
              { value: 'current', label: `Conservar ${current.title}` },
              { value: 'other', label: `Conservar ${other.title}` },
            ]}
          />
          <div className="flex flex-col gap-gutter-xs rounded-md bg-surface-container-low p-gutter-md font-body text-body-md text-on-surface">
            <p>
              Se conserva <strong>{kept?.title}</strong> <span className="text-on-surface-variant">({kept?.subtitle})</span>.
            </p>
            <p>
              <strong>{merged?.title}</strong> <span className="text-on-surface-variant">({merged?.subtitle})</span> queda como «fusionado» y deja de aparecer en las listas.
            </p>
            <p className="text-on-surface-variant">{copy.effects}</p>
          </div>
          {general && <Alert tone="error">{general}</Alert>}
          {errors.source_id && <Alert tone="error">{errors.source_id}</Alert>}
          <FormField label="Motivo" hint="Por ejemplo: «Era el mismo cliente, registrado dos veces»." error={errors.reason}>
            {(control) => <Textarea {...control} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />}
          </FormField>
          <div className="flex items-center justify-between gap-gutter-sm">
            <Button variant="secondary" onClick={() => setOther(null)}>
              Atrás
            </Button>
            <Button type="submit" disabled={merge.isPending}>
              Fusionar
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
