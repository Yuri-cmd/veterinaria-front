import { useState } from 'react'
import { roleName } from '../../../shared/auth'
import { Alert, Modal, Badge, Button, FormField, Input, Spinner } from '../../../shared/ui'
import { useAccessOptions, useUserMutations, useUsers, type AdminUser } from '../api'
import { formMessage } from '../errors'
import { UserForm } from './UserForm'

type Mode = { kind: 'none' } | { kind: 'create' } | { kind: 'edit'; id: string } | { kind: 'suspend'; id: string }

/** Usuarios de la clínica: alta con invitación por correo, roles y sedes, suspensión y reactivación. */
export function UsersPanel() {
  const users = useUsers()
  const options = useAccessOptions().data
  const mutations = useUserMutations()
  const [mode, setMode] = useState<Mode>({ kind: 'none' })
  const [note, setNote] = useState('')
  const rows = users.data ?? []
  const selected = mode.kind === 'edit' || mode.kind === 'suspend' ? rows.find((user) => user.id === mode.id) : undefined
  const close = () => setMode({ kind: 'none' })
  const activationError = formMessage(mutations.activate.error)

  const edit = (user: AdminUser) => {
    mutations.update.reset()
    setMode({ kind: 'edit', id: user.id })
  }

  if (users.isLoading || !options) return <Spinner />

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex justify-end">
        {mode.kind !== 'create' && (
          <Button
            onClick={() => {
              mutations.create.reset()
              setMode({ kind: 'create' })
            }}
          >
            Nuevo usuario
          </Button>
        )}
      </div>

      {mode.kind === 'create' && (
        <Modal label="Nuevo usuario" onClose={close}>
          <UserForm
            options={options}
            pending={mutations.create.isPending}
            error={mutations.create.error}
            onCancel={close}
            onCreate={(input) => mutations.create.mutate(input, { onSuccess: close })}
            onUpdate={() => undefined}
          />
        </Modal>
      )}
      {mode.kind === 'edit' && selected && (
        <Modal label={`Editar a ${selected.name}`} onClose={close}>
          <UserForm
            key={selected.id}
            user={selected}
            options={options}
            pending={mutations.update.isPending}
            error={mutations.update.error}
            onCancel={close}
            onCreate={() => undefined}
            onUpdate={(changes) => mutations.update.mutate({ user: selected, changes }, { onSuccess: close })}
          />
        </Modal>
      )}
      {mode.kind === 'suspend' && selected && (
        <Modal label={`Suspender a ${selected.name}`} onClose={close}>
          <form
            aria-label={`Suspender a ${selected.name}`}
            className="flex flex-col gap-gutter-sm rounded-lg border border-error bg-surface-container-lowest p-gutter-md"
            onSubmit={(event) => {
              event.preventDefault()
              if (note.trim().length >= 5) mutations.suspend.mutate({ user: selected, note: note.trim() }, { onSuccess: () => { setNote(''); close() } })
            }}
          >
            <h3 className="font-title text-title-md text-on-surface">Suspender a {selected.name}</h3>
            {formMessage(mutations.suspend.error) && <Alert tone="error">{formMessage(mutations.suspend.error)}</Alert>}
            <p className="font-body text-body-md text-on-surface-variant">
              Se cerrarán todas sus sesiones y no podrá volver a entrar hasta que lo reactives. Su historial se conserva.
            </p>
            <div className="max-w-xl">
              <FormField label="Motivo" hint="Mínimo 5 caracteres">
                {(controlProps) => <Input {...controlProps} value={note} onChange={(event) => setNote(event.target.value)} />}
              </FormField>
            </div>
            <div className="flex flex-wrap justify-end gap-gutter-sm">
              <Button variant="secondary" onClick={close}>
                Cancelar
              </Button>
              <Button type="submit" variant="danger" disabled={note.trim().length < 5 || mutations.suspend.isPending}>
                Confirmar suspensión
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {activationError && <Alert tone="error">{activationError}</Alert>}

      <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
        <table className="w-full text-left font-body text-body-md">
          <caption className="sr-only">Usuarios de la clínica</caption>
          <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
            <tr>
              <th scope="col" className="px-gutter-md py-gutter-sm">Persona</th>
              <th scope="col" className="px-gutter-md py-gutter-sm">Rol</th>
              <th scope="col" className="px-gutter-md py-gutter-sm">Estado</th>
              <th scope="col" className="px-gutter-md py-gutter-sm"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {rows.map((user) => (
              <tr key={user.id}>
                <td className="px-gutter-md py-gutter-sm">
                  <span className="flex items-center gap-gutter-sm">
                    <span className="font-title text-title-md text-on-surface">{user.name}</span>
                    {user.is_self && <Badge>Tú</Badge>}
                    {user.mfa_enabled && <Badge tone="success">Verificación en 2 pasos</Badge>}
                  </span>
                  <span className="block font-body text-body-md text-on-surface-variant">{user.email}</span>
                </td>
                <td className="px-gutter-md py-gutter-sm">{user.roles.map(roleName).join(', ')}</td>
                <td className="px-gutter-md py-gutter-sm">
                  <Badge tone={user.status === 'active' ? 'success' : 'warning'}>{user.status === 'active' ? 'Activo' : 'Suspendido'}</Badge>
                </td>
                <td className="px-gutter-md py-gutter-xs">
                  <div className="flex items-center justify-end gap-gutter-xs">
                  <Button variant="ghost" size="sm" aria-label={`Editar a ${user.name}`} onClick={() => edit(user)}>
                    Editar
                  </Button>
                  {!user.is_self &&
                    (user.status === 'active' ? (
                      <Button
                        variant="danger-ghost"
                        size="sm"
                        aria-label={`Suspender a ${user.name}`}
                        onClick={() => {
                          mutations.suspend.reset()
                          setNote('')
                          setMode({ kind: 'suspend', id: user.id })
                        }}
                      >
                        Suspender
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" aria-label={`Reactivar a ${user.name}`} disabled={mutations.activate.isPending} onClick={() => mutations.activate.mutate(user)}>
                        Reactivar
                      </Button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
