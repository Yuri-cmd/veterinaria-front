import { useState } from 'react'
import { roleDescription, roleName } from '../../../shared/auth'
import { cn } from '../../../shared/lib/cn'
import { Alert, Badge, Button, CheckboxField, SegmentedControl, Spinner } from '../../../shared/ui'
import { useRoles, useUpdateRole, type RoleInfo } from '../api'
import { formMessage } from '../errors'
import { actionLabel, applyLevel, groupPermissions, levelOf, viewPermissions, type AccessLevel } from '../permissionLabels'

const LEVELS: { value: AccessLevel; label: string; tone?: 'neutral' }[] = [
  { value: 'none', label: 'Sin acceso', tone: 'neutral' },
  { value: 'view', label: 'Solo ver' },
  { value: 'all', label: 'Acceso completo' },
]

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((entry) => b.includes(entry))

/** Roles de la clínica: se elige un perfil y, por cada módulo, un nivel de acceso. El detalle por permiso queda a un clic. */
export function RolesPanel() {
  const roles = useRoles()
  const [selected, setSelected] = useState('')
  const available = roles.data?.meta.permissions ?? []
  const list = [...(roles.data?.data ?? [])].sort((a, b) => roleName(a.name).localeCompare(roleName(b.name), 'es'))
  const role = list.find((entry) => entry.name === selected) ?? list[0]

  if (roles.isLoading) return <Spinner />
  if (!role) return <p className="font-body text-body-md text-on-surface-variant">No hay roles configurados.</p>

  return (
    <div className="grid items-start gap-gutter-lg lg:grid-cols-[17rem_1fr]">
      <ul aria-label="Perfiles" className="flex flex-col gap-gutter-xs">
        {list.map((entry) => {
          const active = entry.name === role.name
          return (
            <li key={entry.name}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setSelected(entry.name)}
                className={cn(
                  'flex w-full flex-col gap-gutter-xs rounded-lg border p-gutter-md text-left transition-colors duration-120 ease-out',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                  active ? 'border-primary bg-secondary-container/30' : 'border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low',
                )}
              >
                <span className="font-title text-title-md text-on-surface">{roleName(entry.name)}</span>
                <span className="font-label text-label-md text-on-surface-variant">
                  {entry.users_count === 1 ? '1 persona' : `${entry.users_count} personas`}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <RoleEditor key={role.name} role={role} available={available} />
    </div>
  )
}

function RoleEditor({ role, available }: { role: RoleInfo; available: string[] }) {
  const mutation = useUpdateRole()
  const [chosen, setChosen] = useState<string[]>(role.permissions)
  const [open, setOpen] = useState<string | null>(null)
  const groups = groupPermissions(available)
  const message = formMessage(mutation.error)
  const dirty = !sameSet(chosen, role.permissions)
  const toggle = (permission: string) =>
    setChosen((current) => (current.includes(permission) ? current.filter((entry) => entry !== permission) : [...current, permission]))

  return (
    <form
      aria-label={`Permisos de ${roleName(role.name)}`}
      className="flex flex-col gap-gutter-lg"
      onSubmit={(event) => {
        event.preventDefault()
        if (!role.locked && dirty) mutation.mutate({ role: role.name, permissions: chosen })
      }}
    >
      <header className="flex flex-col gap-gutter-xs">
        <h2 className="font-title text-title-lg text-on-surface">{roleName(role.name)}</h2>
        {roleDescription(role.name) && <p className="font-body text-body-md text-on-surface-variant">{roleDescription(role.name)}</p>}
        <p className="font-label text-label-md text-on-surface-variant">
          {role.users_count === 1 ? '1 persona tiene' : `${role.users_count} personas tienen`} este rol. Los cambios surten efecto de inmediato y quedan en la auditoría.
        </p>
      </header>
      {role.locked && <Alert tone="info">Este rol es de solo lectura: garantiza que la clínica siempre pueda administrarse.</Alert>}
      {message && <Alert tone="error">{message}</Alert>}
      {mutation.isSuccess && !mutation.error && !dirty && <Alert tone="info">Permisos guardados.</Alert>}

      <ul className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-lowest">
        {groups.map((group) => {
          const level = levelOf(group.permissions, chosen)
          const hasView = viewPermissions(group.permissions).length > 0
          const expanded = open === group.module
          return (
            <li key={group.module} className="flex flex-col gap-gutter-sm px-gutter-md py-gutter-sm">
              <div className="grid items-center gap-gutter-sm md:grid-cols-[minmax(0,1fr)_auto]">
                <span className="flex flex-col items-start gap-gutter-xs">
                  <span className="font-title text-title-md text-on-surface">{group.label}</span>
                  {level === null && <Badge tone="warning">Personalizado</Badge>}
                </span>
                <span className="flex items-center gap-gutter-sm md:justify-end">
                  <SegmentedControl
                    label={`Acceso a ${group.label}`}
                    options={LEVELS.map((option) => ({ ...option, disabled: option.value === 'view' && !hasView }))}
                    value={level}
                    disabled={role.locked}
                    onChange={(next) => setChosen((current) => applyLevel(group.permissions, current, next as AccessLevel))}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-expanded={expanded}
                    aria-label={`${expanded ? 'Ocultar' : 'Ver'} el detalle de ${group.label}`}
                    onClick={() => setOpen(expanded ? null : group.module)}
                  >
                    {expanded ? 'Ocultar detalle' : 'Detalle'}
                  </Button>
                </span>
              </div>
              {expanded && (
                <fieldset disabled={role.locked} className="flex flex-wrap gap-x-gutter-lg gap-y-gutter-sm rounded-base bg-surface-container-low p-gutter-md">
                  <legend className="sr-only">Permisos de {group.label}</legend>
                  {group.permissions.map((permission) => (
                    <CheckboxField key={permission} label={actionLabel(permission)} checked={chosen.includes(permission)} onChange={() => toggle(permission)} />
                  ))}
                </fieldset>
              )}
            </li>
          )
        })}
      </ul>

      {!role.locked && (
        <div className="flex flex-wrap items-center justify-end gap-gutter-md">
          <span className="font-label text-label-md text-on-surface-variant">{dirty ? 'Tienes cambios sin guardar.' : `${chosen.length} permisos activos`}</span>
          <Button type="submit" disabled={!dirty || mutation.isPending}>
            Guardar permisos
          </Button>
        </div>
      )}
    </form>
  )
}
