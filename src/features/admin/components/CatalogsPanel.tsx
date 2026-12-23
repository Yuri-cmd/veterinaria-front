import { useState, type FormEvent } from 'react'
import { ApiError } from '../../../shared/api'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, FormField, Input, Select, Spinner } from '../../../shared/ui'
import { useCatalogItems, useCatalogList, useCatalogMutations, type CatalogItem } from '../api'
import { catalogCode } from '../codes'

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 409) return 'Otra persona cambió este elemento. Se actualizó la lista; inténtalo de nuevo.'
    if (error.status === 422 && 'code' in error.errors) return 'Ya existe un elemento con un nombre parecido. Usa otro nombre.'
    return error.message
  }
  return 'No se pudo completar la operación. Inténtalo de nuevo.'
}

/** Catálogos del sistema y de la clínica: consulta para todos, edición solo con `admin.catalogs.manage`. */
export function CatalogsPanel() {
  const canManage = usePermissions().can('admin.catalogs.manage')
  const catalogs = useCatalogList()
  const [catalog, setCatalog] = useState('')
  const [parent, setParent] = useState('')

  const info = catalogs.data?.find((entry) => entry.key === catalog)
  const parentInfo = catalogs.data?.find((entry) => entry.key === info?.parent)
  const parents = useCatalogItems(parentInfo?.key ?? '', '', false)
  const needsParent = Boolean(info?.parent)
  const items = useCatalogItems(catalog, parent, canManage)
  const mutations = useCatalogMutations(catalog)
  const [error, setError] = useState<string | null>(null)

  const choose = (key: string) => {
    setCatalog(key)
    setParent('')
    setError(null)
  }
  const run = (promise: Promise<unknown>) => {
    setError(null)
    promise.catch((failure: unknown) => setError(errorMessage(failure)))
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-end gap-gutter-md">
        <div className="w-72">
          <FormField label="Catálogo">
            {(controlProps) => (
              <Select
                {...controlProps}
                value={catalog}
                onChange={choose}
                placeholder="Elige un catálogo"
                options={(catalogs.data ?? []).map((entry) => ({ value: entry.key, label: entry.label }))}
              />
            )}
          </FormField>
        </div>
        {needsParent && (
          <div className="w-64">
            <FormField label={parentInfo?.label ?? 'Padre'}>
              {(controlProps) => (
                <Select
                  {...controlProps}
                  value={parent}
                  onChange={setParent}
                  placeholder="Todas"
                  options={[
                    { value: '', label: 'Todas' },
                    ...(parents.data ?? []).map((entry) => ({ value: entry.code, label: entry.name })),
                  ]}
                />
              )}
            </FormField>
          </div>
        )}
      </div>

      {catalogs.isLoading && <Spinner />}
      {error && <Alert tone="error">{error}</Alert>}
      {catalog === '' && !catalogs.isLoading && (
        <p className="font-body text-body-md text-on-surface-variant">Elige una lista (por ejemplo, Especies) para ver y ordenar sus elementos.</p>
      )}

      {info && (
        <>
          {canManage && info.clinic_editable && (
            <NewItemForm
              requiresParent={needsParent}
              parents={parents.data ?? []}
              parentLabel={parentInfo?.label ?? ''}
              pending={mutations.create.isPending}
              onSubmit={(input) => run(mutations.create.mutateAsync(input))}
            />
          )}
          {canManage && !info.clinic_editable && (
            <p className="font-label text-label-md text-on-surface-variant">
              Este catálogo es del sistema: puedes renombrar, activar o desactivar elementos, pero no agregar nuevos.
            </p>
          )}

          {items.isLoading ? (
            <Spinner />
          ) : (
            <ItemsTable
              items={items.data ?? []}
              canManage={canManage}
              onRename={(item, name) => run(mutations.rename.mutateAsync({ item, name }))}
              onToggle={(item) => run(mutations.toggle.mutateAsync(item))}
              onRemove={(item) => run(mutations.remove.mutateAsync(item))}
            />
          )}
        </>
      )}
    </div>
  )
}

interface NewItemFormProps {
  requiresParent: boolean
  parents: CatalogItem[]
  parentLabel: string
  pending: boolean
  onSubmit: (input: { code: string; name: string; parent_code?: string }) => void
}

function NewItemForm({ requiresParent, parents, parentLabel, pending, onSubmit }: NewItemFormProps) {
  const [name, setName] = useState('')
  const [parentCode, setParentCode] = useState('')
  const code = catalogCode(name)
  const valid = code !== '' && name.trim().length >= 2 && (!requiresParent || parentCode !== '')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid) return
    onSubmit({ code, name: name.trim(), ...(requiresParent ? { parent_code: parentCode } : {}) })
    setName('')
  }

  return (
    <form
      onSubmit={submit}
      aria-label="Agregar elemento"
      className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md"
    >
      <h3 className="font-title text-title-md text-on-surface">Agregar a la lista</h3>
      <div className={requiresParent ? 'grid items-end gap-gutter-md sm:grid-cols-[14rem_1fr_auto]' : 'grid items-end gap-gutter-md sm:grid-cols-[1fr_auto]'}>
        {requiresParent && (
          <FormField label={parentLabel}>
            {(controlProps) => (
              <Select
                {...controlProps}
                value={parentCode}
                onChange={setParentCode}
                placeholder="Elige"
                options={parents.map((entry) => ({ value: entry.code, label: entry.name }))}
              />
            )}
          </FormField>
        )}
        <FormField label="Nombre">
          {(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}
        </FormField>
        <Button type="submit" disabled={!valid || pending}>
          Agregar
        </Button>
      </div>
    </form>
  )
}

interface ItemsTableProps {
  items: CatalogItem[]
  canManage: boolean
  onRename: (item: CatalogItem, name: string) => void
  onToggle: (item: CatalogItem) => void
  onRemove: (item: CatalogItem) => void
}

function ItemsTable({ items, canManage, onRename, onToggle, onRemove }: ItemsTableProps) {
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  if (items.length === 0) {
    return <p className="font-body text-body-md text-on-surface-variant">No hay elementos en este catálogo.</p>
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
      <table className="w-full text-left font-body text-body-md">
        <caption className="sr-only">Elementos del catálogo</caption>
        <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
          <tr>
            <th scope="col" className="px-gutter-md py-gutter-sm">Nombre</th>
            <th scope="col" className="px-gutter-md py-gutter-sm">Origen</th>
            <th scope="col" className="px-gutter-md py-gutter-sm">Estado</th>
            {canManage && <th scope="col" className="px-gutter-md py-gutter-sm"><span className="sr-only">Acciones</span></th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {items.map((item) => (
            <tr key={`${item.parent_code ?? ''}/${item.code}`}>
              <td className="px-gutter-md py-gutter-sm">
                {editing === item.code ? (
                  <Input aria-label={`Nombre de ${item.name}`} value={draft} onChange={(event) => setDraft(event.target.value)} />
                ) : (
                  item.name
                )}
              </td>
              <td className="px-gutter-md py-gutter-sm">
                <Badge tone={item.is_system ? 'neutral' : 'success'}>{item.is_system ? 'Sistema' : 'Clínica'}</Badge>
              </td>
              <td className="px-gutter-md py-gutter-sm">
                <Badge tone={item.is_active ? 'success' : 'warning'}>{item.is_active ? 'Activo' : 'Inactivo'}</Badge>
              </td>
              {canManage && (
                <td className="px-gutter-md py-gutter-xs">
                  <div className="flex flex-wrap items-center justify-end gap-gutter-xs">
                  {editing === item.code ? (
                    <>
                      <Button
                        size="sm"
                        disabled={draft.trim().length < 2}
                        onClick={() => {
                          onRename(item, draft.trim())
                          setEditing(null)
                        }}
                      >
                        Guardar
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setEditing(null)}>
                        Cancelar
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditing(item.code)
                          setDraft(item.name)
                        }}
                      >
                        Renombrar
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => onToggle(item)}>
                        {item.is_active ? 'Desactivar' : 'Activar'}
                      </Button>
                      {!item.is_system && (
                        <Button variant="danger-ghost" size="sm" onClick={() => onRemove(item)}>
                          Eliminar
                        </Button>
                      )}
                    </>
                  )}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
