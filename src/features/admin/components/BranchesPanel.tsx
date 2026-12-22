import { useState } from 'react'
import { Badge, FormField, Select, Spinner } from '../../../shared/ui'
import { useBranchAreas, useBranchResources, useBranches } from '../api'

/** Sedes de la clínica con sus áreas y recursos (consultorios, quirófanos, camas…). Solo lectura. */
export function BranchesPanel() {
  const branches = useBranches()
  const [selected, setSelected] = useState('')
  const branchId = selected || branches.data?.[0]?.id || ''
  const areas = useBranchAreas(branchId)
  const resources = useBranchResources(branchId)
  const branch = branches.data?.find((entry) => entry.id === branchId)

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
              onChange={setSelected}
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

      <section aria-labelledby="areas-title" className="flex flex-col gap-gutter-sm">
        <h2 id="areas-title" className="font-title text-title-lg text-on-surface">Áreas</h2>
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
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="resources-title" className="flex flex-col gap-gutter-sm">
        <h2 id="resources-title" className="font-title text-title-lg text-on-surface">Recursos</h2>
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
