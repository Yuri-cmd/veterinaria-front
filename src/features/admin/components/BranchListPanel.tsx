import { useState } from 'react'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, Modal, Spinner } from '../../../shared/ui'
import { useBranchMutations, useBranches, useClinicPlan, type Branch } from '../api'
import { BranchForm } from './FacilityForms'

type Editing = { kind: 'new' } | { kind: 'edit'; branch: Branch } | null

/** Las sedes de la clínica: alta, edición y activar/desactivar. Una sede inactiva conserva su historial. */
export function BranchListPanel() {
  const canManage = usePermissions().can('admin.branches.manage')
  const branches = useBranches()
  const plan = useClinicPlan()
  const mutations = useBranchMutations()
  const [editing, setEditing] = useState<Editing>(null)

  const limit = plan.data?.limits?.branches
  const atLimit = limit?.limit != null && (limit.used ?? 0) >= limit.limit
  const close = () => setEditing(null)

  if (branches.isLoading) return <Spinner label="Cargando sedes" />

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-lg text-on-surface">Sedes</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            {limit ? `Usas ${limit.used ?? 0} de ${limit.limit ?? 'ilimitadas'} sedes de tu plan. ` : ''}
            Una sede desactivada deja de ofrecerse, pero conserva todo su historial.
          </p>
        </div>
        {canManage && editing?.kind !== 'new' && (
          <Button
            disabled={atLimit}
            onClick={() => {
              mutations.create.reset()
              setEditing({ kind: 'new' })
            }}
          >
            Nueva sede
          </Button>
        )}
      </div>

      {atLimit && canManage && <Alert tone="info">Llegaste al límite de sedes de tu plan. Para agregar más, pide ampliarlo a soporte.</Alert>}

      {editing && (
        <Modal label={editing.kind === 'edit' ? `Editar ${editing.branch.name}` : 'Nueva sede'} onClose={close}>
          <BranchForm
            key={editing.kind === 'edit' ? editing.branch.id : 'nueva'}
            branch={editing.kind === 'edit' ? editing.branch : undefined}
            pending={mutations.create.isPending || mutations.update.isPending}
            error={editing.kind === 'edit' ? mutations.update.error : mutations.create.error}
            onCancel={close}
            onSubmit={(input) => {
              const done = { onSuccess: close }
              if (editing.kind === 'edit') mutations.update.mutate({ branch: editing.branch, changes: input }, done)
              else mutations.create.mutate(input, done)
            }}
          />
        </Modal>
      )}

      <ul className="grid gap-gutter-md sm:grid-cols-2 xl:grid-cols-3">
        {(branches.data ?? []).map((branch) => (
          <li key={branch.id} className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
            <div className="flex items-start justify-between gap-gutter-sm">
              <span className="font-title text-title-md text-on-surface">{branch.name}</span>
              <Badge tone={branch.status === 'active' ? 'success' : 'warning'}>{branch.status === 'active' ? 'Activa' : 'Inactiva'}</Badge>
            </div>
            <span className="font-body text-body-md text-on-surface-variant">{branch.address ?? 'Sin dirección'}</span>
            {canManage && (
              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Editar ${branch.name}`}
                  onClick={() => {
                    mutations.update.reset()
                    setEditing({ kind: 'edit', branch })
                  }}
                >
                  Editar
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
