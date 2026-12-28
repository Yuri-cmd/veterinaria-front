import { useState } from 'react'
import { usePermissions } from '../../../shared/auth'
import { Badge, Button, Modal, Spinner } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import { useCatalogItems, useLinkableUsers, useStaff, useStaffMutations, type StaffMember, type StaffStatus } from '../api'
import { StaffDetail } from './StaffDetail'
import { StaffForm } from './StaffForm'

const STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  active: { label: 'Activo', tone: 'success' },
  offboarded: { label: 'Dado de baja', tone: 'neutral' },
  suspended: { label: 'Suspendido', tone: 'warning' },
}

const FILTERS: readonly { value: StaffStatus; label: string }[] = [
  { value: 'active', label: 'Activos' },
  { value: 'offboarded', label: 'Dados de baja' },
]

function CredentialBadge({ member }: { member: StaffMember }) {
  if (member.credentials.length === 0) return <span className="text-on-surface-variant">Sin credenciales</span>
  return (
    <Badge tone={member.professional_credential_valid ? 'success' : 'warning'}>
      {member.professional_credential_valid ? 'Colegiatura vigente' : 'Colegiatura no vigente'}
    </Badge>
  )
}

type Mode = { kind: 'none' } | { kind: 'create' } | { kind: 'edit'; id: string } | { kind: 'detail'; id: string }

/** Personal de la clínica: listado, alta y edición, colegiatura (CMVP) y baja (C12). */
export function StaffPanel() {
  const canManage = usePermissions().can('staff.staff.manage')
  const [status, setStatus] = useState<StaffStatus>('active')
  const [mode, setMode] = useState<Mode>({ kind: 'none' })
  const staff = useStaff(status)
  const documentTypes = useCatalogItems('document_type', '', false).data ?? []
  const specialties = useCatalogItems('specialty', '', false).data ?? []
  const mutations = useStaffMutations()
  const linkableUsers = useLinkableUsers(canManage).data ?? []

  const rows = staff.data ?? []
  const selected = mode.kind === 'edit' || mode.kind === 'detail' ? rows.find((member) => member.id === mode.id) : undefined
  const close = () => setMode({ kind: 'none' })

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div role="group" aria-label="Estado del personal" className="flex gap-gutter-xs">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={status === filter.value}
              onClick={() => {
                setStatus(filter.value)
                close()
              }}
              className={cn(
                'rounded-full px-gutter-md py-gutter-xs font-label text-label-md focus-visible:outline-2 focus-visible:outline-primary',
                status === filter.value ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container',
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
        {canManage && mode.kind !== 'create' && (
          <Button
            onClick={() => {
              mutations.create.reset()
              setMode({ kind: 'create' })
            }}
          >
            Nuevo personal
          </Button>
        )}
      </div>

      {mode.kind === 'create' && (
        <Modal label="Nuevo personal" onClose={close}>
          <StaffForm
            documentTypes={documentTypes}
            specialties={specialties}
            linkableUsers={linkableUsers}
            pending={mutations.create.isPending}
            error={mutations.create.error}
            onCancel={close}
            // La lista se actualiza antes de que corra este callback: si ya se abrió una ficha, no se debe cerrar.
            onSubmit={(input) => mutations.create.mutate(input, { onSuccess: () => setMode((current) => (current.kind === 'create' ? { kind: 'none' } : current)) })}
          />
        </Modal>
      )}
      {mode.kind === 'edit' && selected && (
        <Modal label={`Editar a ${selected.full_name}`} onClose={() => setMode({ kind: 'detail', id: selected.id })}>
          <StaffForm
            key={selected.id}
            member={selected}
            documentTypes={documentTypes}
            specialties={specialties}
            linkableUsers={linkableUsers}
            pending={mutations.update.isPending}
            error={mutations.update.error}
            onCancel={() => setMode({ kind: 'detail', id: selected.id })}
            onSubmit={(changes) => mutations.update.mutate({ member: selected, changes }, { onSuccess: () => setMode({ kind: 'detail', id: selected.id }) })}
          />
        </Modal>
      )}
      {mode.kind === 'detail' && selected && (
        <Modal label={`Ficha de ${selected.full_name}`} onClose={close}>
          <StaffDetail
            key={selected.id}
            member={selected}
            specialties={specialties}
            onClose={close}
            onEdit={() => {
              mutations.update.reset()
              setMode({ kind: 'edit', id: selected.id })
            }}
          />
        </Modal>
      )}

      {staff.isLoading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">
          {status === 'active' ? 'No hay personal registrado.' : 'No hay personal dado de baja.'}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
          <table className="w-full text-left font-body text-body-md">
            <caption className="sr-only">Personal de la clínica</caption>
            <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm">Nombre</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Cargo</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Documento</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Credencial</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Estado</th>
                <th scope="col" className="px-gutter-md py-gutter-sm"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {rows.map((member) => {
                const state = STATUS[member.status] ?? { label: member.status, tone: 'neutral' as const }
                return (
                  <tr key={member.id}>
                    <td className="px-gutter-md py-gutter-sm">
                      <div className="flex flex-col">
                        <span>{member.full_name}</span>
                        {member.user && <span className="font-label text-label-md text-on-surface-variant">{member.user.email}</span>}
                      </div>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">{member.job_title ?? '—'}</td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md">{member.document_number}</td>
                    <td className="px-gutter-md py-gutter-sm"><CredentialBadge member={member} /></td>
                    <td className="px-gutter-md py-gutter-sm"><Badge tone={state.tone}>{state.label}</Badge></td>
                    <td className="px-gutter-md py-gutter-xs text-right">
                      <Button variant="ghost" size="sm" aria-label={`Ver detalle de ${member.full_name}`} onClick={() => setMode({ kind: 'detail', id: member.id })}>
                        Detalle
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
