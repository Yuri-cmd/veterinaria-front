import { useState } from 'react'
import { usePermissions } from '../../../shared/auth'
import { Badge, Button, FormField, Select, Spinner } from '../../../shared/ui'
import {
  useAreaMutations,
  useBranchAreas,
  useBranchHours,
  useBranchResources,
  useBranches,
  useFacilityTypes,
  useResourceMutations,
  useSetBranchHours,
  type Area,
  type FacilityResource,
} from '../api'
import { AreaForm, ResourceForm } from './FacilityForms'
import { HoursEditor } from './HoursEditor'

type Editing = { kind: 'area'; area?: Area } | { kind: 'resource'; resource?: FacilityResource } | null

/** Sedes de la clínica: áreas, recursos y horario de atención. Se edita solo con `admin.branches.manage`. */
export function BranchesPanel() {
  const canManage = usePermissions().can('admin.branches.manage')
  const branches = useBranches()
  const types = useFacilityTypes().data
  const [selected, setSelected] = useState('')
  const [editing, setEditing] = useState<Editing>(null)
  const branchId = selected || branches.data?.[0]?.id || ''
  const branch = branches.data?.find((entry) => entry.id === branchId)

  const areas = useBranchAreas(branchId, canManage)
  const resources = useBranchResources(branchId, canManage)
  const hours = useBranchHours(branchId)
  const areaMutations = useAreaMutations(branchId)
  const resourceMutations = useResourceMutations(branchId)
  const setHours = useSetBranchHours(branchId)

  const choose = (id: string) => {
    setSelected(id)
    setEditing(null)
    areaMutations.create.reset()
    areaMutations.update.reset()
    resourceMutations.create.reset()
    resourceMutations.update.reset()
    setHours.reset()
  }
  const close = () => setEditing(null)

  if (branches.isLoading) return <Spinner />
  if ((branches.data ?? []).length === 0) {
    return <p className="font-body text-body-md text-on-surface-variant">No hay sedes registradas.</p>
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="w-72">
        <FormField label="Sede">
          {(controlProps) => (
            <Select
              {...controlProps}
              value={branchId}
              onChange={choose}
              options={(branches.data ?? []).map((entry) => ({ value: entry.id, label: entry.name }))}
            />
          )}
        </FormField>
      </div>

      {branch && (
        <p className="font-body text-body-md text-on-surface-variant">
          {branch.name} · <span className="font-mono text-mono-md">{branch.code}</span>
          {branch.address ? ` · ${branch.address}` : ''}
        </p>
      )}

      <section aria-labelledby="hours-title" className="flex flex-col gap-gutter-sm">
        <h2 id="hours-title" className="font-title text-title-lg text-on-surface">Horario de atención</h2>
        {hours.isLoading ? (
          <Spinner />
        ) : (
          <HoursEditor
            key={`${branchId}:${JSON.stringify(hours.data)}`}
            initial={hours.data ?? []}
            canManage={canManage}
            pending={setHours.isPending}
            error={setHours.error}
            saved={setHours.isSuccess}
            onSave={(ranges) => setHours.mutate(ranges)}
          />
        )}
      </section>

      <section aria-labelledby="areas-title" className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-md">
          <h2 id="areas-title" className="font-title text-title-lg text-on-surface">Áreas</h2>
          {canManage && editing?.kind !== 'area' && (
            <Button
              onClick={() => {
                areaMutations.create.reset()
                setEditing({ kind: 'area' })
              }}
            >
              Nueva área
            </Button>
          )}
        </div>

        {editing?.kind === 'area' && (
          <AreaForm
            key={editing.area?.id ?? 'nueva'}
            area={editing.area}
            types={types}
            pending={areaMutations.create.isPending || areaMutations.update.isPending}
            error={editing.area ? areaMutations.update.error : areaMutations.create.error}
            onCancel={close}
            onSubmit={(input) => {
              const done = { onSuccess: close }
              if (editing.area) areaMutations.update.mutate({ area: editing.area, changes: input }, done)
              else areaMutations.create.mutate(input, done)
            }}
          />
        )}

        {areas.isLoading ? (
          <Spinner />
        ) : (
          <ul className="grid gap-gutter-sm sm:grid-cols-2 xl:grid-cols-4">
            {(areas.data ?? []).map((area) => (
              <li key={area.id} className="flex flex-col gap-gutter-xs rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
                <span className="font-title text-title-md text-on-surface">{area.name}</span>
                <span className="font-label text-label-md text-on-surface-variant">{area.kind_label}</span>
                <span className="flex items-center justify-between">
                  <span className="font-mono text-mono-md text-on-surface-variant">{area.code}</span>
                  <Badge tone={area.is_active ? 'success' : 'warning'}>{area.is_active ? 'Activa' : 'Inactiva'}</Badge>
                </span>
                {canManage && (
                  <Button
                    variant="secondary"
                    aria-label={`Editar área ${area.name}`}
                    onClick={() => {
                      areaMutations.update.reset()
                      setEditing({ kind: 'area', area })
                    }}
                  >
                    Editar
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="resources-title" className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-md">
          <h2 id="resources-title" className="font-title text-title-lg text-on-surface">Recursos</h2>
          {canManage && editing?.kind !== 'resource' && (
            <Button
              onClick={() => {
                resourceMutations.create.reset()
                setEditing({ kind: 'resource' })
              }}
            >
              Nuevo recurso
            </Button>
          )}
        </div>

        {editing?.kind === 'resource' && (
          <ResourceForm
            key={editing.resource?.id ?? 'nuevo'}
            resource={editing.resource}
            areas={(areas.data ?? []).filter((area) => area.is_active)}
            types={types}
            pending={resourceMutations.create.isPending || resourceMutations.update.isPending}
            error={editing.resource ? resourceMutations.update.error : resourceMutations.create.error}
            onCancel={close}
            onSubmit={(input) => {
              const done = { onSuccess: close }
              if (editing.resource) resourceMutations.update.mutate({ resource: editing.resource, changes: input }, done)
              else resourceMutations.create.mutate(input, done)
            }}
          />
        )}

        {resources.isLoading ? (
          <Spinner />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
            <table className="w-full text-left font-body text-body-md">
              <caption className="sr-only">Recursos de la sede</caption>
              <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-gutter-sm">Nombre</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm">Código</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm">Tipo</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm">Capacidad</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm">Estado</th>
                  {canManage && <th scope="col" className="px-gutter-md py-gutter-sm">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {(resources.data ?? []).map((resource) => (
                  <tr key={resource.id}>
                    <td className="px-gutter-md py-gutter-sm">{resource.name}</td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md">{resource.code}</td>
                    <td className="px-gutter-md py-gutter-sm">{resource.type_label}</td>
                    <td className="px-gutter-md py-gutter-sm tabular-nums">{resource.capacity}</td>
                    <td className="px-gutter-md py-gutter-sm">
                      <Badge tone={resource.is_active ? 'success' : 'warning'}>{resource.is_active ? 'Activo' : 'Inactivo'}</Badge>
                    </td>
                    {canManage && (
                      <td className="px-gutter-md py-gutter-sm">
                        <Button
                          variant="secondary"
                          aria-label={`Editar recurso ${resource.name}`}
                          onClick={() => {
                            resourceMutations.update.reset()
                            setEditing({ kind: 'resource', resource })
                          }}
                        >
                          Editar
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
