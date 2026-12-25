import { useState } from 'react'
import { useClientLookup } from '../../../shared/clients'
import { Button, CheckboxField, IconInput, Select } from '../../../shared/ui'
import { QuickClientForm } from './QuickClientForm'
import type { OwnerInput, Relationship } from '../api'
import { RELATIONSHIP_LABEL } from '../labels'

export interface ChosenOwner extends Required<OwnerInput> {
  full_name: string
}

interface OwnerPickerProps {
  owners: ChosenOwner[]
  onChange: (owners: ChosenOwner[]) => void
  error?: string
}

const NON_PRIMARY: Relationship[] = ['family', 'caretaker', 'breeder', 'other']

/** Elige a los titulares del paciente: se busca al cliente por nombre, documento o teléfono. El primero es el titular principal. */
export function OwnerPicker({ owners, onChange, error }: OwnerPickerProps) {
  const [text, setText] = useState('')
  const [creating, setCreating] = useState(false)
  const lookup = useClientLookup(text)
  const results = (lookup.data ?? []).filter((client) => !owners.some((owner) => owner.client_id === client.id))

  const add = (client: { id: string; full_name: string }) => {
    onChange([
      ...owners,
      {
        client_id: client.id, full_name: client.full_name, is_primary: owners.length === 0, relationship: owners.length === 0 ? 'owner' : 'family',
        can_pick_up: false, can_receive_info: false, can_receive_results: false, can_authorize_procedures: false,
      },
    ])
    setText('')
    setCreating(false)
  }
  const patch = (id: string, changes: Partial<ChosenOwner>) => onChange(owners.map((owner) => (owner.client_id === id ? { ...owner, ...changes } : owner)))
  const makePrimary = (id: string) => onChange(owners.map((owner) => ({ ...owner, is_primary: owner.client_id === id, relationship: owner.client_id === id ? 'owner' : owner.relationship === 'owner' ? 'family' : owner.relationship })))
  const remove = (id: string) => {
    const rest = owners.filter((owner) => owner.client_id !== id)
    onChange(rest.length > 0 && !rest.some((owner) => owner.is_primary) ? rest.map((owner, index) => ({ ...owner, is_primary: index === 0 })) : rest)
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-gutter-xs">
        <label htmlFor="owner-search" className="font-label text-label-lg text-on-surface">Titular</label>
        <IconInput id="owner-search" icon="search" type="search" placeholder="Busca al cliente por nombre, documento o teléfono" value={text} onChange={(event) => setText(event.target.value)} />
        {text.trim().length >= 2 && results.length > 0 && (
          <ul aria-label="Clientes encontrados" className="divide-y divide-outline-variant rounded border border-outline-variant bg-surface-container-lowest">
            {results.map((client) => (
              <li key={client.id}>
                <button type="button" onClick={() => add(client)} className="flex w-full flex-col px-gutter-md py-gutter-sm text-left hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-primary">
                  <span className="font-body text-body-md text-on-surface">{client.full_name}</span>
                  <span className="font-label text-label-md text-on-surface-variant">{client.document_number}{client.primary_phone ? ` · ${client.primary_phone}` : ''}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {text.trim().length >= 2 && !lookup.isFetching && !creating && (
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <p className="font-label text-label-md text-on-surface-variant">{results.length === 0 ? 'No se encontró ningún cliente con esa búsqueda.' : '¿No está en la lista?'}</p>
            <Button variant="secondary" size="sm" onClick={() => setCreating(true)}>
              Registrar al titular ahora
            </Button>
          </div>
        )}
        {creating && <QuickClientForm initialName={text.trim()} onCreated={add} onCancel={() => setCreating(false)} />}
        {error && <p className="font-label text-label-md text-error">{error}</p>}
      </div>

      {owners.length > 0 && (
        <ul className="flex flex-col gap-gutter-sm">
          {owners.map((owner) => (
            <li key={owner.client_id} className="flex flex-col gap-gutter-sm rounded border border-outline-variant p-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-title text-title-md text-on-surface">
                  {owner.full_name}
                  {owner.is_primary && <span className="ml-gutter-sm font-label text-label-md text-primary">Titular principal</span>}
                </span>
                <div className="flex gap-gutter-xs">
                  {!owner.is_primary && (
                    <Button variant="ghost" size="sm" onClick={() => makePrimary(owner.client_id)}>
                      Hacer principal
                    </Button>
                  )}
                  <Button variant="danger-ghost" size="sm" onClick={() => remove(owner.client_id)}>
                    Quitar
                  </Button>
                </div>
              </div>
              {!owner.is_primary && (
                <div className="flex flex-col gap-gutter-sm">
                  <div className="max-w-xs">
                    <Select
                      aria-label={`Relación de ${owner.full_name}`}
                      value={owner.relationship}
                      onChange={(value) => patch(owner.client_id, { relationship: value as Relationship })}
                      options={NON_PRIMARY.map((value) => ({ value, label: RELATIONSHIP_LABEL[value] }))}
                    />
                  </div>
                  <div className="flex flex-wrap gap-x-gutter-lg gap-y-gutter-xs">
                    <CheckboxField label="Puede recoger" checked={owner.can_pick_up} onChange={(event) => patch(owner.client_id, { can_pick_up: event.target.checked })} />
                    <CheckboxField label="Recibe información" checked={owner.can_receive_info} onChange={(event) => patch(owner.client_id, { can_receive_info: event.target.checked })} />
                    <CheckboxField label="Recibe resultados" checked={owner.can_receive_results} onChange={(event) => patch(owner.client_id, { can_receive_results: event.target.checked })} />
                    <CheckboxField label="Autoriza procedimientos" checked={owner.can_authorize_procedures} onChange={(event) => patch(owner.client_id, { can_authorize_procedures: event.target.checked })} />
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
