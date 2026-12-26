import { useState, type FormEvent } from 'react'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, FormField, Input } from '../../../shared/ui'
import { useStaffMutations, type CatalogItem, type StaffCredential, type StaffMember } from '../api'
import { fieldErrors, formMessage } from '../errors'
import { StaffSchedulePanel } from './StaffSchedulePanel'

const CREDENTIAL_STATUS: Record<StaffCredential['status'], { label: string; tone: 'success' | 'warning' | 'danger' }> = {
  pending: { label: 'Pendiente de verificar', tone: 'warning' },
  verified: { label: 'Verificada', tone: 'success' },
  rejected: { label: 'Rechazada', tone: 'danger' },
}

interface StaffDetailProps {
  member: StaffMember
  specialties: CatalogItem[]
  onEdit: () => void
  onClose: () => void
}

/** Detalle de una persona: colegiatura (CMVP) con su verificación, y baja del colaborador. */
export function StaffDetail({ member, specialties, onEdit, onClose }: StaffDetailProps) {
  const { can } = usePermissions()
  const canManage = can('staff.staff.manage')
  const canVerify = can('staff.credential.verify')
  const mutations = useStaffMutations()
  const active = member.status === 'active'
  const specialtyNames = member.specialties.map((code) => specialties.find((item) => item.code === code)?.name ?? code)

  return (
    <section aria-label={`Detalle de ${member.full_name}`} className="flex flex-col gap-gutter-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-title text-title-lg text-on-surface">{member.full_name}</h3>
          <p className="font-body text-body-md text-on-surface-variant">
            {member.job_title ?? 'Sin cargo'}
            {specialtyNames.length > 0 ? ` · ${specialtyNames.join(', ')}` : ''}
          </p>
          <p className="font-body text-body-md text-on-surface-variant">
            {member.user ? `Entra al sistema como ${member.user.email}` : 'Sin acceso al sistema'}
          </p>
          {member.terminated_at && <Badge tone="neutral">Dado de baja</Badge>}
        </div>
        <div className="flex gap-gutter-sm">
          {canManage && active && (
            <Button variant="secondary" onClick={onEdit}>
              Editar
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cerrar detalle
          </Button>
        </div>
      </header>

      <section aria-labelledby="cred-title" className="flex flex-col gap-gutter-sm">
        <h4 id="cred-title" className="font-title text-title-md text-on-surface">Colegiatura (CMVP)</h4>
        {formMessage(mutations.verifyCredential.error) && <Alert tone="error">{formMessage(mutations.verifyCredential.error)}</Alert>}
        {member.credentials.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">Sin colegiatura registrada.</p>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {member.credentials.map((credential) => (
              <CredentialRow
                key={credential.id}
                credential={credential}
                canVerify={canVerify && active}
                pending={mutations.verifyCredential.isPending}
                onDecide={(decision, note) => mutations.verifyCredential.mutate({ member, credential, decision, note })}
              />
            ))}
          </ul>
        )}
        {canManage && active && (
          <AddCredentialForm
            pending={mutations.addCredential.isPending}
            error={mutations.addCredential.error}
            onSubmit={(number, expiresAt, done) => mutations.addCredential.mutate({ member, number, expiresAt }, { onSuccess: done })}
          />
        )}
      </section>

      <StaffSchedulePanel staffId={member.id} active={active} />

      {canManage && active && (
        <OffboardSection
          name={member.full_name}
          pending={mutations.offboard.isPending}
          error={mutations.offboard.error}
          onConfirm={(note) => mutations.offboard.mutate({ member, note }, { onSuccess: onClose })}
        />
      )}
    </section>
  )
}

interface CredentialRowProps {
  credential: StaffCredential
  canVerify: boolean
  pending: boolean
  onDecide: (decision: 'verified' | 'rejected', note: string) => void
}

function CredentialRow({ credential, canVerify, pending, onDecide }: CredentialRowProps) {
  const [rejecting, setRejecting] = useState(false)
  const [note, setNote] = useState('')
  const status = CREDENTIAL_STATUS[credential.status]

  return (
    <li className="flex flex-col gap-gutter-sm rounded-base border border-outline-variant p-gutter-md">
      <div className="flex flex-wrap items-center gap-gutter-md">
        <span className="font-mono text-mono-md text-on-surface">{credential.number}</span>
        <Badge tone={status.tone}>{status.label}</Badge>
        {credential.expires_at && (
          <span className="font-label text-label-md text-on-surface-variant">
            {credential.expired ? 'Venció el' : 'Vence el'} {credential.expires_at}
          </span>
        )}
        {credential.expired && <Badge tone="danger">Vencida</Badge>}
      </div>
      {canVerify && credential.status === 'pending' && !rejecting && (
        <div className="flex gap-gutter-sm">
          <Button disabled={pending} onClick={() => onDecide('verified', '')}>
            Verificar
          </Button>
          <Button variant="danger" disabled={pending} onClick={() => setRejecting(true)}>
            Rechazar
          </Button>
        </div>
      )}
      {rejecting && (
        <div className="flex flex-col gap-gutter-sm">
          <FormField label="Motivo del rechazo">
            {(controlProps) => <Input {...controlProps} value={note} onChange={(event) => setNote(event.target.value)} />}
          </FormField>
          <div className="flex gap-gutter-sm">
            <Button variant="danger" disabled={pending || note.trim().length < 3} onClick={() => onDecide('rejected', note.trim())}>
              Confirmar rechazo
            </Button>
            <Button variant="secondary" onClick={() => setRejecting(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </li>
  )
}

interface AddCredentialFormProps {
  pending: boolean
  error: unknown
  onSubmit: (number: string, expiresAt: string | null, done: () => void) => void
}

function AddCredentialForm({ pending, error, onSubmit }: AddCredentialFormProps) {
  const [number, setNumber] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const errors = fieldErrors(error)
  const message = formMessage(error)
  const valid = /^[0-9A-Za-z-]+$/.test(number)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || pending) return
    onSubmit(number, expiresAt === '' ? null : expiresAt, () => {
      setNumber('')
      setExpiresAt('')
    })
  }

  return (
    <form onSubmit={submit} aria-label="Registrar colegiatura" className="flex flex-col gap-gutter-sm">
      {message && <Alert tone="error">{message}</Alert>}
      <div className="flex flex-wrap items-start gap-gutter-md">
        <div className="w-52">
          <FormField label="Número de colegiatura" error={errors.number}>
            {(controlProps) => <Input {...controlProps} value={number} onChange={(event) => setNumber(event.target.value)} />}
          </FormField>
        </div>
        <div className="w-48">
          <FormField label="Vence" error={errors.expires_at}>
            {(controlProps) => <Input {...controlProps} type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} />}
          </FormField>
        </div>
        <div className="pt-[1.65rem]">
          <Button type="submit" disabled={!valid || pending}>
            Registrar
          </Button>
        </div>
      </div>
    </form>
  )
}

interface OffboardSectionProps {
  name: string
  pending: boolean
  error: unknown
  onConfirm: (note: string) => void
}

function OffboardSection({ name, pending, error, onConfirm }: OffboardSectionProps) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const message = formMessage(error)
  const errors = fieldErrors(error)

  return (
    <section aria-labelledby="offboard-title" className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
      <h4 id="offboard-title" className="font-title text-title-md text-on-surface">Baja del colaborador</h4>
      {message && <Alert tone="error">{message}</Alert>}
      {!open ? (
        <div>
          <Button variant="danger" onClick={() => setOpen(true)}>
            Dar de baja
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          <p className="font-body text-body-md text-on-surface-variant">
            Se cerrarán todas las sesiones de {name} y no podrá volver a entrar. Su historial y todo lo que registró se conserva.
          </p>
          <div className="max-w-xl">
            <FormField label="Motivo de la baja" hint="Mínimo 5 caracteres" error={errors.note}>
              {(controlProps) => <Input {...controlProps} value={note} onChange={(event) => setNote(event.target.value)} />}
            </FormField>
          </div>
          <div className="flex gap-gutter-sm">
            <Button variant="danger" disabled={pending || note.trim().length < 5} onClick={() => onConfirm(note.trim())}>
              Confirmar baja
            </Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
