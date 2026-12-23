import { useState, type FormEvent } from 'react'
import { roleName } from '../../../shared/auth'
import { Alert, Button, CheckboxField, FormField, Input } from '../../../shared/ui'
import type { AccessOptions, AdminUser, NewUserInput, UserChanges } from '../api'
import { fieldErrors, formMessage } from '../errors'

interface UserFormProps {
  user?: AdminUser
  options: AccessOptions
  pending: boolean
  error: unknown
  onCreate: (input: NewUserInput) => void
  onUpdate: (changes: UserChanges) => void
  onCancel: () => void
}

/** Alta o edición de un usuario. Quien se edita a sí mismo solo cambia su nombre: roles y sedes los cambia otra persona. */
export function UserForm({ user, options, pending, error, onCreate, onUpdate, onCancel }: UserFormProps) {
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [roles, setRoles] = useState<string[]>(user?.roles ?? [])
  const [branchIds, setBranchIds] = useState<string[]>(user?.branch_ids ?? [])
  const errors = fieldErrors(error)
  const message = formMessage(error)
  const self = user?.is_self ?? false
  const valid = name.trim().length >= 3 && (user !== undefined || /^\S+@\S+\.\S+$/.test(email)) && (self || roles.length > 0)

  const toggle = (list: string[], set: (next: string[]) => void, value: string) =>
    set(list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || pending) return
    if (!user) onCreate({ name: name.trim(), email: email.trim(), roles, branch_ids: branchIds })
    else if (self) onUpdate({ name: name.trim() })
    else onUpdate({ name: name.trim(), roles, branch_ids: branchIds })
  }

  const title = user ? `Editar a ${user.name}` : 'Nuevo usuario'

  return (
    <form onSubmit={submit} aria-label={title} className="flex flex-col gap-gutter-md rounded-lg border border-primary bg-surface-container-lowest p-gutter-md">
      <h3 className="font-title text-title-md text-on-surface">{title}</h3>
      {message && <Alert tone="error">{message}</Alert>}
      {!user && (
        <Alert tone="info">La persona recibirá un correo con un enlace para crear su contraseña. No se define una contraseña aquí.</Alert>
      )}
      {self && <Alert tone="info">Tus roles y sedes los cambia otra persona de la administración.</Alert>}
      <div className="grid gap-gutter-md sm:grid-cols-2">
        <FormField label="Nombre" error={errors.name}>
          {(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}
        </FormField>
        <FormField label="Correo" error={errors.email}>
          {(controlProps) => <Input {...controlProps} type="email" disabled={user !== undefined} value={email} onChange={(event) => setEmail(event.target.value)} />}
        </FormField>
      </div>

      <fieldset disabled={self} className="flex flex-col gap-gutter-sm">
        <legend className="font-label text-label-lg text-on-surface">Roles</legend>
        <div className="flex flex-wrap gap-x-gutter-lg gap-y-gutter-sm">
          {options.roles.map((role) => (
            <CheckboxField key={role} label={roleName(role)} checked={roles.includes(role)} onChange={() => toggle(roles, setRoles, role)} />
          ))}
        </div>
        {(errors.roles || errors['roles.0']) && <p className="font-label text-label-md text-error">{errors.roles ?? errors['roles.0']}</p>}
      </fieldset>

      <fieldset disabled={self} className="flex flex-col gap-gutter-sm">
        <legend className="font-label text-label-lg text-on-surface">Sedes</legend>
        <div className="flex flex-wrap gap-x-gutter-lg gap-y-gutter-sm">
          {options.branches.map((branch) => (
            <CheckboxField key={branch.id} label={branch.name} checked={branchIds.includes(branch.id)} onChange={() => toggle(branchIds, setBranchIds, branch.id)} />
          ))}
        </div>
        <p className="font-label text-label-md text-on-surface-variant">Los roles que ven todas las sedes (administración, dirección médica, auditoría) no necesitan una sede asignada.</p>
        {errors.branch_ids && <p className="font-label text-label-md text-error">{errors.branch_ids}</p>}
      </fieldset>

      <div className="flex gap-gutter-sm">
        <Button type="submit" disabled={!valid || pending}>
          Guardar
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
