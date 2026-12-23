import { useState } from 'react'
import { roleName } from '../../../shared/auth'
import { Alert, Badge, Button, CheckboxField, FormField, Select, Spinner } from '../../../shared/ui'
import { useRoles, useUpdateRole, type RoleInfo } from '../api'
import { formMessage } from '../errors'
import { actionLabel, groupPermissions } from '../permissionLabels'

/** Roles de la clínica y sus permisos. El rol de administración es de solo lectura para que la clínica nunca se quede sin administrar. */
export function RolesPanel() {
  const roles = useRoles()
  const [selected, setSelected] = useState('')
  const available = roles.data?.meta.permissions ?? []
  const list = roles.data?.data ?? []
  const role = list.find((entry) => entry.name === selected) ?? list[0]

  if (roles.isLoading) return <Spinner />
  if (!role) return <p className="font-body text-body-md text-on-surface-variant">No hay roles configurados.</p>

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="w-80">
        <FormField label="Rol">
          {(controlProps) => (
            <Select
              {...controlProps}
              value={role.name}
              onChange={setSelected}
              options={list.map((entry) => ({ value: entry.name, label: roleName(entry.name) }))}
            />
          )}
        </FormField>
      </div>
      <RoleEditor key={role.name} role={role} available={available} />
    </div>
  )
}

function RoleEditor({ role, available }: { role: RoleInfo; available: string[] }) {
  const mutation = useUpdateRole()
  const [chosen, setChosen] = useState<string[]>(role.permissions)
  const groups = groupPermissions(available)
  const message = formMessage(mutation.error)

  const toggle = (permission: string) =>
    setChosen((current) => (current.includes(permission) ? current.filter((entry) => entry !== permission) : [...current, permission]))
  const toggleModule = (permissions: string[], all: boolean) =>
    setChosen((current) => (all ? current.filter((entry) => !permissions.includes(entry)) : [...new Set([...current, ...permissions])]))

  return (
    <form
      aria-label={`Permisos de ${roleName(role.name)}`}
      className="flex flex-col gap-gutter-lg"
      onSubmit={(event) => {
        event.preventDefault()
        if (!role.locked) mutation.mutate({ role: role.name, permissions: chosen })
      }}
    >
      <p className="font-body text-body-md text-on-surface-variant">
        {role.users_count === 1 ? '1 persona tiene' : `${role.users_count} personas tienen`} este rol. Los cambios surten efecto de inmediato y quedan en la auditoría.
      </p>
      {role.locked && <Alert tone="info">Este rol es de solo lectura: garantiza que la clínica siempre pueda administrarse.</Alert>}
      {message && <Alert tone="error">{message}</Alert>}
      {mutation.isSuccess && !mutation.error && <Alert tone="info">Permisos guardados.</Alert>}

      <div className="grid gap-gutter-md lg:grid-cols-2 xl:grid-cols-3">
        {groups.map((group) => {
          const all = group.permissions.every((permission) => chosen.includes(permission))
          return (
            <fieldset key={group.module} disabled={role.locked} className="flex flex-col gap-gutter-xs rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
              <legend className="flex items-center gap-gutter-sm px-gutter-xs font-title text-title-md text-on-surface">
                {group.label}
                {!role.locked && (
                  <button
                    type="button"
                    onClick={() => toggleModule(group.permissions, all)}
                    className="font-label text-label-md font-normal text-primary hover:underline"
                  >
                    {all ? 'Quitar todos' : 'Marcar todos'}
                  </button>
                )}
              </legend>
              {group.permissions.map((permission) => (
                <div key={permission} className="flex flex-col">
                  <CheckboxField label={actionLabel(permission)} checked={chosen.includes(permission)} onChange={() => toggle(permission)} />
                  <span className="pl-6 font-mono text-mono-md text-on-surface-variant">{permission}</span>
                </div>
              ))}
            </fieldset>
          )
        })}
      </div>

      {!role.locked && (
        <div className="flex items-center gap-gutter-md">
          <Button type="submit" disabled={mutation.isPending}>
            Guardar permisos
          </Button>
          <Badge>{chosen.length} permisos</Badge>
        </div>
      )}
    </form>
  )
}
