import { useState, type FormEvent } from 'react'
import { roleDescription, roleName } from '../../../shared/auth'
import { Alert, Button, ChoiceCard, FormField, Input, StepForm } from '../../../shared/ui'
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

const EMAIL = /^\S+@\S+\.\S+$/
const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value])

/**
 * Alta (en pasos: persona → rol → sedes) o edición (una sola página) de un usuario.
 * Quien se edita a sí mismo solo cambia su nombre: roles y sedes los cambia otra persona.
 */
export function UserForm(props: UserFormProps) {
  return props.user ? <EditUserForm {...props} user={props.user} /> : <NewUserForm {...props} />
}

function RolePicker({ options, value, onChange, disabled, error }: { options: AccessOptions; value: string[]; onChange: (next: string[]) => void; disabled?: boolean; error?: string }) {
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-gutter-sm">
      <legend className="font-label text-label-lg text-on-surface">Rol</legend>
      <p className="font-label text-label-md text-on-surface-variant">Define qué puede ver y hacer. Puedes elegir más de uno.</p>
      <div className="grid gap-gutter-sm sm:grid-cols-2 xl:grid-cols-3">
        {[...options.roles].sort((a, b) => roleName(a).localeCompare(roleName(b), 'es')).map((role) => (
          <ChoiceCard key={role} title={roleName(role)} description={roleDescription(role)} checked={value.includes(role)} onChange={() => onChange(toggle(value, role))} />
        ))}
      </div>
      {error && <p className="font-label text-label-md text-error">{error}</p>}
    </fieldset>
  )
}

function BranchPicker({ options, value, onChange, disabled, error }: { options: AccessOptions; value: string[]; onChange: (next: string[]) => void; disabled?: boolean; error?: string }) {
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-gutter-sm">
      <legend className="font-label text-label-lg text-on-surface">Sedes donde trabajará</legend>
      <div className="grid gap-gutter-sm sm:grid-cols-2 xl:grid-cols-3">
        {options.branches.map((branch) => (
          <ChoiceCard key={branch.id} title={branch.name} checked={value.includes(branch.id)} onChange={() => onChange(toggle(value, branch.id))} />
        ))}
      </div>
      <p className="font-label text-label-md text-on-surface-variant">
        Los roles que ven todas las sedes (administración, dirección médica, auditoría) no necesitan una sede asignada.
      </p>
      {error && <p className="font-label text-label-md text-error">{error}</p>}
    </fieldset>
  )
}

function NewUserForm({ options, pending, error, onCreate, onCancel }: UserFormProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [roles, setRoles] = useState<string[]>([])
  const [branchIds, setBranchIds] = useState<string[]>([])
  const errors = fieldErrors(error)
  const branchNames = options.branches.filter((branch) => branchIds.includes(branch.id)).map((branch) => branch.name)

  return (
    <StepForm
      title="Nuevo usuario"
      submitLabel="Crear usuario"
      pending={pending}
      message={formMessage(error)}
      errors={errors}
      onCancel={onCancel}
      onSubmit={() => onCreate({ name: name.trim(), email: email.trim(), roles, branch_ids: branchIds })}
      steps={[
        {
          label: 'Persona',
          valid: name.trim().length >= 3 && EMAIL.test(email),
          errorFields: ['name', 'email'],
          content: (
            <>
              <Alert tone="info">La persona recibirá un correo con un enlace para crear su contraseña. No se define una contraseña aquí.</Alert>
              <div className="grid items-start gap-gutter-md sm:grid-cols-2">
                <FormField label="Nombre" error={errors.name}>
                  {(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}
                </FormField>
                <FormField label="Correo" error={errors.email}>
                  {(controlProps) => <Input {...controlProps} type="email" value={email} onChange={(event) => setEmail(event.target.value)} />}
                </FormField>
              </div>
            </>
          ),
        },
        {
          label: 'Rol',
          valid: roles.length > 0,
          errorFields: ['roles', 'roles.0'],
          content: <RolePicker options={options} value={roles} onChange={setRoles} error={errors.roles ?? errors['roles.0']} />,
        },
        {
          label: 'Sedes',
          valid: true,
          errorFields: ['branch_ids'],
          content: <BranchPicker options={options} value={branchIds} onChange={setBranchIds} error={errors.branch_ids} />,
        },
      ]}
      summary={
        <p className="rounded-base bg-surface-container-low p-gutter-md font-body text-body-md text-on-surface">
          Vas a crear a <strong>{name.trim()}</strong> ({email.trim()}) con el rol {roles.map(roleName).join(', ')}
          {branchNames.length > 0 ? `, en ${branchNames.join(', ')}` : ''}.
        </p>
      }
    />
  )
}

function EditUserForm({ user, options, pending, error, onUpdate, onCancel }: UserFormProps & { user: AdminUser }) {
  const [name, setName] = useState(user.name)
  const [roles, setRoles] = useState<string[]>(user.roles)
  const [branchIds, setBranchIds] = useState<string[]>(user.branch_ids)
  const errors = fieldErrors(error)
  const message = formMessage(error)
  const self = user.is_self
  const valid = name.trim().length >= 3 && (self || roles.length > 0)
  const title = `Editar a ${user.name}`

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || pending) return
    onUpdate(self ? { name: name.trim() } : { name: name.trim(), roles, branch_ids: branchIds })
  }

  return (
    <form onSubmit={submit} aria-label={title} className="flex flex-col gap-gutter-lg rounded-lg border border-primary bg-surface-container-lowest p-gutter-md">
      <h3 className="font-title text-title-md text-on-surface">{title}</h3>
      {message && <Alert tone="error">{message}</Alert>}
      {self && <Alert tone="info">Tus roles y sedes los cambia otra persona de la administración.</Alert>}
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        <FormField label="Nombre" error={errors.name}>
          {(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}
        </FormField>
        <FormField label="Correo">{(controlProps) => <Input {...controlProps} type="email" disabled value={user.email} readOnly />}</FormField>
      </div>
      <RolePicker options={options} value={roles} onChange={setRoles} disabled={self} error={errors.roles ?? errors['roles.0']} />
      <BranchPicker options={options} value={branchIds} onChange={setBranchIds} disabled={self} error={errors.branch_ids} />
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || pending}>
          Guardar
        </Button>
      </div>
    </form>
  )
}
