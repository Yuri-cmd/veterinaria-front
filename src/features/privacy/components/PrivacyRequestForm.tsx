import { useState, type FormEvent } from 'react'
import { useClientLookup } from '../../../shared/clients'
import { Alert, Button, CheckboxField, FormField, IconInput, Input, Select, Textarea } from '../../../shared/ui'
import { privacyFieldErrors, privacyMessage, usePrivacyMutations, usePrivacyTypes, type IdentityCheck, type PrivacyChannel, type PrivacyType } from '../api'
import { CHANNEL_LABEL, IDENTITY_CHECK_LABEL } from '../labels'

const options = <T extends string>(labels: Record<T, string>) => (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))
const todayLocal = () => new Date().toLocaleDateString('en-CA')

/** Registrar que un cliente pidió ejercer un derecho sobre sus datos personales. El sistema calcula el plazo. */
export function PrivacyRequestForm({ onDone, onCancel }: { onDone: (id: string) => void; onCancel: () => void }) {
  const { create } = usePrivacyMutations()
  const types = usePrivacyTypes().data ?? []
  const [person, setPerson] = useState<{ id: string; name: string } | null>(null)
  const [text, setText] = useState('')
  const [type, setType] = useState<PrivacyType>('access')
  const [channel, setChannel] = useState<PrivacyChannel>('in_person')
  const [receivedOn, setReceivedOn] = useState(todayLocal())
  const [byRepresentative, setByRepresentative] = useState(false)
  const [representative, setRepresentative] = useState('')
  const [detail, setDetail] = useState('')
  const [identity, setIdentity] = useState<IdentityCheck>('document_seen')
  const [missing, setMissing] = useState<Record<string, string>>({})
  const lookup = useClientLookup(person ? '' : text)
  const results = lookup.data ?? []
  const errors = { ...missing, ...privacyFieldErrors(create.error) }
  const message = privacyMessage(create.error)
  const term = types.find((item) => item.code === type)?.term_days

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problems: Record<string, string> = {}
    if (!person) problems.client_id = 'Elige al cliente.'
    if (detail.trim().length < 10) problems.detail = 'Cuenta con un poco más de detalle qué pide la persona (al menos 10 letras).'
    if (byRepresentative && representative.trim() === '') problems.requester_name = 'Escribe el nombre de quien la presenta.'
    setMissing(problems)
    if (Object.keys(problems).length > 0 || !person) return
    create.mutate(
      { client_id: person.id, type, channel, received_on: receivedOn, requester_name: byRepresentative ? representative.trim() : null, detail: detail.trim(), identity_check: identity },
      { onSuccess: (created) => onDone(created.id) },
    )
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Nueva solicitud de datos personales" className="flex flex-col gap-gutter-md">
      {message && <Alert tone="error">{message}</Alert>}
      {person ? (
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <span className="font-title text-title-md text-on-surface">{person.name}</span>
          <Button variant="secondary" size="sm" onClick={() => setPerson(null)}>
            Cambiar cliente
          </Button>
        </div>
      ) : (
        <FormField label="¿De quién son los datos?" hint="Búscalo por nombre, documento o teléfono." error={errors.client_id}>
          {(control) => (
            <div className="flex flex-col gap-gutter-xs">
              <IconInput {...control} icon="search" type="search" placeholder="Busca al cliente" value={text} onChange={(event) => setText(event.target.value)} />
              {text.trim().length >= 2 && results.length > 0 && (
                <ul aria-label="Clientes encontrados" className="divide-y divide-outline-variant rounded border border-outline-variant bg-surface-container-lowest">
                  {results.map((client) => (
                    <li key={client.id}>
                      <button type="button" onClick={() => setPerson({ id: client.id, name: client.full_name })} className="flex w-full flex-col px-gutter-md py-gutter-sm text-left hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-primary">
                        <span className="font-body text-body-md text-on-surface">{client.full_name}</span>
                        <span className="font-label text-label-md text-on-surface-variant">{client.document_number}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {text.trim().length >= 2 && !lookup.isFetching && results.length === 0 && <p className="font-label text-label-md text-on-surface-variant">No se encontró a nadie con esa búsqueda.</p>}
            </div>
          )}
        </FormField>
      )}

      <FormField label="¿Qué pide?" hint={term ? `Hay que responderle en ${term} días hábiles.` : undefined} error={errors.type}>
        {(control) => <Select {...control} value={type} onChange={(value) => setType(value as PrivacyType)} options={types.map((item) => ({ value: item.code, label: item.name }))} />}
      </FormField>

      <div className="grid gap-gutter-md sm:grid-cols-2">
        <FormField label="¿Cómo la presentó?" error={errors.channel}>
          {(control) => <Select {...control} value={channel} onChange={(value) => setChannel(value as PrivacyChannel)} options={options(CHANNEL_LABEL)} />}
        </FormField>
        <FormField label="¿Cuándo la recibimos?" error={errors.received_on}>
          {(control) => <Input {...control} type="date" max={todayLocal()} value={receivedOn} onChange={(event) => setReceivedOn(event.target.value)} />}
        </FormField>
      </div>

      <CheckboxField label="La presenta un representante, no el propio cliente" checked={byRepresentative} onChange={(event) => setByRepresentative(event.target.checked)} />
      {byRepresentative && (
        <FormField label="Nombre del representante" error={errors.requester_name}>
          {(control) => <Input {...control} value={representative} onChange={(event) => setRepresentative(event.target.value)} />}
        </FormField>
      )}

      <FormField label="Detalle de lo que pide" hint="Con sus palabras: qué dato quiere ver, corregir, eliminar o que no se use." error={errors.detail}>
        {(control) => <Textarea {...control} rows={3} maxLength={2000} value={detail} onChange={(event) => setDetail(event.target.value)} />}
      </FormField>

      <FormField label="¿Cómo se comprobó quién es?" error={errors.identity_check}>
        {(control) => <Select {...control} value={identity} onChange={(value) => setIdentity(value as IdentityCheck)} options={options(IDENTITY_CHECK_LABEL)} />}
      </FormField>

      <div className="flex flex-wrap justify-between gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? 'Registrando…' : 'Registrar solicitud'}
        </Button>
      </div>
    </form>
  )
}
