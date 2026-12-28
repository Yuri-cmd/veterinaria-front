import { useState, type FormEvent } from 'react'
import { useClientLookup } from '../../../shared/clients'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, CheckboxField, FormField, IconInput, Input, Select, Textarea } from '../../../shared/ui'
import type { BadgeTone } from '../../../shared/ui'
import { patientFieldErrors, patientMessage, useGuardianMutations, type GuardianInput, type GuardianRelationship, type Patient, type PatientOwnerLink } from '../api'
import { GUARDIAN_SCOPES, GUARDIAN_STATUS_LABEL, RELATIONSHIP_LABEL } from '../labels'

const TONE: Record<PatientOwnerLink['status'], BadgeTone> = { active: 'success', scheduled: 'warning', ended: 'neutral' }
const RELATIONSHIPS: GuardianRelationship[] = ['family', 'caretaker', 'breeder', 'other']
const day = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' })
const dayOf = (iso: string) => day.format(new Date(`${iso}T12:00:00`))

function validity(link: PatientOwnerLink): string {
  if (link.ended_at) return `Se terminó el ${day.format(new Date(link.ended_at))}`
  if (link.starts_at && link.ends_at) return `Del ${dayOf(link.starts_at)} al ${dayOf(link.ends_at)}`
  if (link.starts_at) return `Desde el ${dayOf(link.starts_at)}`
  if (link.ends_at) return `Hasta el ${dayOf(link.ends_at)}`
  return 'Sin fecha de término'
}

interface GuardianFormProps {
  patientId: string
  item?: PatientOwnerLink
  linked: string[]
  onDone: () => void
  onCancel: () => void
}

function GuardianForm({ patientId, item, linked, onDone, onCancel }: GuardianFormProps) {
  const { save } = useGuardianMutations(patientId)
  const [person, setPerson] = useState<{ id: string; name: string } | null>(item ? { id: item.client_id, name: item.full_name ?? '' } : null)
  const [text, setText] = useState('')
  const [relationship, setRelationship] = useState<GuardianRelationship>((item?.relationship as GuardianRelationship | undefined) ?? 'family')
  const [scopes, setScopes] = useState<Record<string, boolean>>({
    can_pick_up: item?.can_pick_up ?? false,
    can_receive_info: item?.can_receive_info ?? false,
    can_receive_results: item?.can_receive_results ?? false,
    can_authorize_procedures: item?.can_authorize_procedures ?? false,
  })
  const [evidence, setEvidence] = useState(item?.evidence ?? '')
  const [startsAt, setStartsAt] = useState(item?.starts_at ?? '')
  const [endsAt, setEndsAt] = useState(item?.ends_at ?? '')
  const [missing, setMissing] = useState<Record<string, string>>({})
  const lookup = useClientLookup(person ? '' : text)
  const results = (lookup.data ?? []).filter((client) => !linked.includes(client.id))
  const errors = { ...missing, ...patientFieldErrors(save.error) }
  const message = patientMessage(save.error)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problems: Record<string, string> = {}
    if (!person) problems.client_id = 'Elige a la persona.'
    if (!Object.values(scopes).some(Boolean)) problems.can_pick_up = 'Elige al menos una autorización.'
    if (evidence.trim().length < 3) problems.evidence = 'Indica con qué se respalda la autorización.'
    setMissing(problems)
    if (Object.keys(problems).length > 0 || !person) return
    const input: GuardianInput = {
      relationship, can_pick_up: scopes.can_pick_up ?? false, can_receive_info: scopes.can_receive_info ?? false,
      can_receive_results: scopes.can_receive_results ?? false, can_authorize_procedures: scopes.can_authorize_procedures ?? false,
      evidence: evidence.trim(), starts_at: startsAt || null, ends_at: endsAt || null,
    }
    save.mutate({ clientId: person.id, input, isNew: item === undefined }, { onSuccess: onDone })
  }

  return (
    <form onSubmit={submit} noValidate aria-label={item ? `Editar la autorización de ${item.full_name}` : 'Agregar responsable'} className="flex flex-col gap-gutter-md rounded border border-primary bg-surface-container-low p-gutter-md">
      {message && <Alert tone="error">{message}</Alert>}
      {person ? (
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <span className="font-title text-title-md text-on-surface">{person.name}</span>
          {!item && (
            <Button variant="secondary" size="sm" onClick={() => setPerson(null)}>
              Cambiar persona
            </Button>
          )}
        </div>
      ) : (
        <FormField label="Persona" hint="Búscala por nombre, documento o teléfono. Si no está, regístrala primero en Clientes." error={errors.client_id}>
          {(control) => (
            <div className="flex flex-col gap-gutter-xs">
              <IconInput {...control} icon="search" type="search" placeholder="Busca a la persona" value={text} onChange={(event) => setText(event.target.value)} />
              {text.trim().length >= 2 && results.length > 0 && (
                <ul aria-label="Personas encontradas" className="divide-y divide-outline-variant rounded border border-outline-variant bg-surface-container-lowest">
                  {results.map((client) => (
                    <li key={client.id}>
                      <button type="button" onClick={() => setPerson({ id: client.id, name: client.full_name })} className="flex w-full flex-col px-gutter-md py-gutter-sm text-left hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-primary">
                        <span className="font-body text-body-md text-on-surface">{client.full_name}</span>
                        <span className="font-label text-label-md text-on-surface-variant">{client.document_number}{client.primary_phone ? ` · ${client.primary_phone}` : ''}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {text.trim().length >= 2 && !lookup.isFetching && results.length === 0 && <p className="font-label text-label-md text-on-surface-variant">No se encontró a nadie disponible con esa búsqueda.</p>}
            </div>
          )}
        </FormField>
      )}

      <FormField label="Relación con el paciente">
        {(control) => <Select {...control} value={relationship} onChange={(value) => setRelationship(value as GuardianRelationship)} options={RELATIONSHIPS.map((value) => ({ value, label: RELATIONSHIP_LABEL[value] }))} />}
      </FormField>

      <fieldset className="flex flex-col gap-gutter-xs">
        <legend className="font-label text-label-lg text-on-surface">¿Qué puede hacer?</legend>
        <p className="font-label text-label-md text-on-surface-variant">Cada permiso es independiente: quien puede recoger no recibe información clínica por eso.</p>
        {GUARDIAN_SCOPES.map((scope) => (
          <CheckboxField key={scope.key} label={scope.label} checked={scopes[scope.key] ?? false} onChange={(event) => setScopes({ ...scopes, [scope.key]: event.target.checked })} />
        ))}
        {errors.can_pick_up && <p role="alert" className="font-label text-label-md text-error">{errors.can_pick_up}</p>}
      </fieldset>

      <FormField label="¿Con qué se respalda?" hint="Ej.: firmó el formato de autorización, lo confirmó el titular por teléfono." error={errors.evidence}>
        {(control) => <Textarea {...control} rows={2} maxLength={200} value={evidence} onChange={(event) => setEvidence(event.target.value)} />}
      </FormField>

      <div className="grid gap-gutter-md sm:grid-cols-2">
        <FormField label="Desde (opcional)" error={errors.starts_at}>
          {(control) => <Input {...control} type="date" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} />}
        </FormField>
        <FormField label="Hasta (opcional)" hint="Vacío si no vence." error={errors.ends_at}>
          {(control) => <Input {...control} type="date" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} />}
        </FormField>
      </div>

      <div className="flex flex-wrap justify-between gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Guardando…' : item ? 'Guardar cambios' : 'Agregar responsable'}
        </Button>
      </div>
    </form>
  )
}

function ScopeChips({ link }: { link: PatientOwnerLink }) {
  const granted = GUARDIAN_SCOPES.filter((scope) => link[scope.key])
  if (granted.length === 0) return <span className="font-label text-label-md text-on-surface-variant">Sin autorizaciones</span>

  return (
    <ul aria-label="Autorizaciones" className="flex flex-wrap gap-gutter-xs">
      {granted.map((scope) => (
        <li key={scope.key}>
          <Badge tone="neutral">{scope.label}</Badge>
        </li>
      ))}
    </ul>
  )
}

/** Quién más, además del titular, puede recoger, recibir información o resultados, o autorizar procedimientos. */
export function GuardiansPanel({ patient }: { patient: Patient }) {
  const canManage = usePermissions().can('patients.patient.update') && patient.status !== 'deceased' && patient.status !== 'merged'
  const { end } = useGuardianMutations(patient.id)
  const [step, setStep] = useState<{ kind: 'list' } | { kind: 'add' } | { kind: 'edit'; clientId: string }>({ kind: 'list' })
  const [ending, setEnding] = useState<string | null>(null)
  const primary = patient.owners.filter((owner) => owner.is_primary)
  const guardians = patient.owners.filter((owner) => !owner.is_primary)
  const back = () => setStep({ kind: 'list' })

  return (
    <section aria-label="Responsables y autorizaciones" className="flex flex-col gap-gutter-md">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h4 className="font-title text-title-lg text-on-surface">Responsables y autorizaciones</h4>
          <p className="font-body text-body-md text-on-surface-variant">Quién más puede recoger a {patient.name}, recibir información o resultados, o autorizar procedimientos.</p>
        </div>
        {canManage && step.kind === 'list' && <Button onClick={() => setStep({ kind: 'add' })}>+ Agregar responsable</Button>}
      </header>

      {step.kind === 'add' && <GuardianForm patientId={patient.id} linked={patient.owners.map((owner) => owner.client_id)} onDone={back} onCancel={back} />}
      {end.error && <Alert tone="error">{patientMessage(end.error)}</Alert>}

      <ul className="flex flex-col divide-y divide-outline-variant rounded border border-outline-variant">
        {primary.map((owner) => (
          <li key={owner.client_id} className="flex flex-col gap-gutter-xs px-gutter-md py-gutter-sm">
            <span className="flex flex-wrap items-center gap-gutter-sm font-title text-title-md text-on-surface">
              {owner.full_name} <Badge tone="success">Titular principal</Badge>
            </span>
            <span className="font-label text-label-md text-on-surface-variant">Puede hacerlo todo. Se cambia desde «Editar» en la ficha.</span>
          </li>
        ))}
        {guardians.map((link) =>
          step.kind === 'edit' && step.clientId === link.client_id ? (
            <li key={link.client_id} className="p-gutter-md">
              <GuardianForm patientId={patient.id} item={link} linked={[]} onDone={back} onCancel={back} />
            </li>
          ) : (
            <li key={link.client_id} className="flex flex-col gap-gutter-sm px-gutter-md py-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="flex flex-wrap items-center gap-gutter-sm font-title text-title-md text-on-surface">
                  {link.full_name} <span className="font-body text-body-md text-on-surface-variant">({RELATIONSHIP_LABEL[link.relationship]})</span>
                  <Badge tone={TONE[link.status]}>{GUARDIAN_STATUS_LABEL[link.status]}</Badge>
                </span>
                {canManage && (
                  <div className="flex flex-wrap gap-gutter-sm">
                    <Button variant="secondary" size="sm" aria-label={`${link.status === 'ended' ? 'Renovar' : 'Editar'} a ${link.full_name}`} onClick={() => setStep({ kind: 'edit', clientId: link.client_id })}>
                      {link.status === 'ended' ? 'Renovar' : 'Editar'}
                    </Button>
                    {link.status !== 'ended' && ending !== link.client_id && (
                      <Button variant="secondary" size="sm" aria-label={`Terminar la autorización de ${link.full_name}`} onClick={() => setEnding(link.client_id)}>
                        Terminar
                      </Button>
                    )}
                  </div>
                )}
              </div>
              <ScopeChips link={link} />
              <span className="font-label text-label-md text-on-surface-variant">
                {validity(link)}
                {link.evidence ? ` · Respaldo: ${link.evidence}` : ''}
              </span>
              {ending === link.client_id && (
                <div role="alert" className="flex flex-wrap items-center gap-gutter-sm rounded bg-surface-container-low p-gutter-sm">
                  <span className="font-body text-body-md text-on-surface">¿Terminar la autorización de {link.full_name}? Dejará de regir de inmediato y queda en el historial.</span>
                  <Button variant="danger" size="sm" disabled={end.isPending} onClick={() => end.mutate(link.client_id, { onSettled: () => setEnding(null) })}>
                    Sí, terminar
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setEnding(null)}>
                    No
                  </Button>
                </div>
              )}
            </li>
          ),
        )}
        {guardians.length === 0 && <li className="px-gutter-md py-gutter-sm font-body text-body-md text-on-surface-variant">Nadie más tiene autorizaciones sobre este paciente.</li>}
      </ul>
    </section>
  )
}
