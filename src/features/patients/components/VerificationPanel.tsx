import { useState, type FormEvent } from 'react'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, FormField, Input, Select, Textarea } from '../../../shared/ui'
import {
  patientFieldErrors,
  patientMessage,
  useRecordVerification,
  useVerifications,
  type IdentityVerification,
  type Patient,
  type VerificationChannel,
  type VerificationMethod,
  type VerificationScope,
} from '../api'
import { VERIFICATION_CHANNEL_LABEL, VERIFICATION_METHOD_LABEL, VERIFICATION_SCOPE_LABEL } from '../labels'

const NOBODY = ''
const stamp = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' })
const options = <T extends string>(labels: Record<T, string>) => (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))

function Result({ item }: { item: IdentityVerification }) {
  return (
    <div role="status" className="flex flex-col gap-gutter-xs">
      <Alert tone={item.authorized ? 'info' : 'error'}>
        {item.authorized
          ? `${item.person?.name ?? 'La persona'} sí puede: ${item.scope_label.toLowerCase()}.`
          : `No dar lo solicitado. ${item.reason ?? ''}`}
      </Alert>
      {item.authorized && item.phone_matches === false && (
        <Alert tone="error">El número desde el que llaman no es el que está registrado para esta persona. Confirma su identidad por otro medio antes de continuar.</Alert>
      )}
    </div>
  )
}

function VerificationForm({ patient, onResult }: { patient: Patient; onResult: (item: IdentityVerification) => void }) {
  const record = useRecordVerification(patient.id)
  const [client, setClient] = useState(patient.owners.find((owner) => owner.is_primary)?.client_id ?? NOBODY)
  const [scope, setScope] = useState<VerificationScope>('receive_info')
  const [channel, setChannel] = useState<VerificationChannel>('phone')
  const [method, setMethod] = useState<VerificationMethod>('document_and_pet')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const errors = patientFieldErrors(record.error)
  const message = patientMessage(record.error)
  const people = [{ value: NOBODY, label: 'Alguien que no figura en la ficha' }, ...patient.owners.map((owner) => ({ value: owner.client_id, label: owner.full_name ?? 'Responsable' }))]

  const submit = (event: FormEvent) => {
    event.preventDefault()
    record.mutate(
      { client_id: client === NOBODY ? null : client, scope, channel, method, caller_phone: phone.trim() || null, note: note.trim() || null },
      { onSuccess: onResult },
    )
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Verificar identidad" className="flex flex-col gap-gutter-md rounded border border-primary bg-surface-container-low p-gutter-md">
      {message && <Alert tone="error">{message}</Alert>}
      <div className="grid gap-gutter-md sm:grid-cols-2">
        <FormField label="¿Quién lo pide?">{(control) => <Select {...control} value={client} onChange={setClient} options={people} />}</FormField>
        <FormField label="¿Qué pide?">{(control) => <Select {...control} value={scope} onChange={(value) => setScope(value as VerificationScope)} options={options(VERIFICATION_SCOPE_LABEL)} />}</FormField>
        <FormField label="¿Por qué medio?">{(control) => <Select {...control} value={channel} onChange={(value) => setChannel(value as VerificationChannel)} options={options(VERIFICATION_CHANNEL_LABEL)} />}</FormField>
        <FormField label="¿Cómo comprobaste quién es?">{(control) => <Select {...control} value={method} onChange={(value) => setMethod(value as VerificationMethod)} options={options(VERIFICATION_METHOD_LABEL)} />}</FormField>
      </div>
      {channel !== 'in_person' && (
        <FormField label="Número desde el que llaman (opcional)" hint="Sirve para avisarte si no es el que tiene registrado." error={errors.caller_phone}>
          {(control) => <Input {...control} type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />}
        </FormField>
      )}
      <FormField label="Nota (opcional)">{(control) => <Textarea {...control} rows={2} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />}</FormField>
      <div className="flex justify-end">
        <Button type="submit" disabled={record.isPending}>
          {record.isPending ? 'Comprobando…' : 'Comprobar y registrar'}
        </Button>
      </div>
    </form>
  )
}

/** R14: antes de dar información o entregar al paciente, se comprueba si la persona está autorizada y se deja constancia. */
export function VerificationPanel({ patient }: { patient: Patient }) {
  const canRecord = usePermissions().can('patients.verification.record')
  const history = useVerifications(patient.id, true)
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState<IdentityVerification | null>(null)

  return (
    <section aria-label="Verificación de identidad" className="flex flex-col gap-gutter-md">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h4 className="font-title text-title-lg text-on-surface">Verificación de identidad</h4>
          <p className="font-body text-body-md text-on-surface-variant">Antes de dar información o entregar a {patient.name}, comprueba que quien lo pide esté autorizado. Queda constancia de quién, cómo y cuándo.</p>
        </div>
        {canRecord && !open && <Button onClick={() => setOpen(true)}>+ Verificar identidad</Button>}
      </header>

      {open && (
        <VerificationForm
          patient={patient}
          onResult={(item) => {
            setResult(item)
            setOpen(false)
          }}
        />
      )}
      {result && !open && <Result item={result} />}

      {history.isError && <Alert tone="error">No se pudo cargar el historial de verificaciones.</Alert>}
      <ul aria-label="Verificaciones recientes" className="flex flex-col divide-y divide-outline-variant rounded border border-outline-variant">
        {(history.data ?? []).map((item) => (
          <li key={item.id} className="flex flex-col gap-gutter-xs px-gutter-md py-gutter-sm">
            <span className="flex flex-wrap items-center gap-gutter-sm font-title text-title-md text-on-surface">
              {item.person?.name ?? 'Persona que no figura'} <Badge tone={item.authorized ? 'success' : 'danger'}>{item.authorized ? 'Autorizada' : 'No autorizada'}</Badge>
            </span>
            <span className="font-label text-label-md text-on-surface-variant">
              {item.scope_label} · {VERIFICATION_CHANNEL_LABEL[item.channel]} · {VERIFICATION_METHOD_LABEL[item.method]}
              {item.caller_phone ? ` · Teléfono ${item.caller_phone}` : ''}
            </span>
            <span className="font-label text-label-md text-on-surface-variant">
              {stamp.format(new Date(item.created_at))}
              {item.verified_by ? ` · Registró ${item.verified_by.name}` : ''}
              {item.reason ? ` · ${item.reason}` : ''}
            </span>
          </li>
        ))}
        {history.data?.length === 0 && <li className="px-gutter-md py-gutter-sm font-body text-body-md text-on-surface-variant">Aún no se ha verificado a nadie.</li>}
      </ul>
    </section>
  )
}
