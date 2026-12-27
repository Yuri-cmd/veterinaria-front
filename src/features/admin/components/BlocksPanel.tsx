import { useState } from 'react'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, CheckboxField, FormField, Input, Modal, Select, Spinner } from '../../../shared/ui'
import { useBlockableResources, useResourceBlockMutations, useResourceBlocks, type ResourceBlock, type ResourceBlockInput } from '../api'
import { fieldErrors, formMessage } from '../errors'

const day = new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric', month: 'short' })

function when(date: string, time: string): string {
  return `${day.format(new Date(`${date}T00:00:00`)).replace(/\./g, '')} · ${time}`
}

function todayIso(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

interface BlockFormProps {
  pending: boolean
  error: unknown
  onSubmit: (input: ResourceBlockInput) => void
  onCancel: () => void
}

/** Bloquear un recurso: cuál, desde cuándo, hasta cuándo y por qué. */
function BlockForm({ pending, error, onSubmit, onCancel }: BlockFormProps) {
  const resources = useBlockableResources()
  const [resourceId, setResourceId] = useState('')
  const [startsOn, setStartsOn] = useState(todayIso)
  const [startsTime, setStartsTime] = useState('09:00')
  const [endsOn, setEndsOn] = useState(todayIso)
  const [endsTime, setEndsTime] = useState('18:00')
  const [reason, setReason] = useState('')
  const errors = fieldErrors(error)
  const message = formMessage(error)
  const valid = resourceId !== '' && startsOn !== '' && endsOn !== '' && startsTime !== '' && endsTime !== '' && reason.trim().length >= 3

  return (
    <form
      aria-label="Nuevo bloqueo"
      className="mx-auto flex w-full max-w-xl flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-lg"
      onSubmit={(event) => {
        event.preventDefault()
        if (valid && !pending) onSubmit({ resource_id: resourceId, starts_on: startsOn, starts_time: startsTime, ends_on: endsOn, ends_time: endsTime, reason: reason.trim() })
      }}
    >
      <h3 className="font-title text-title-lg text-on-surface">Bloquear un recurso</h3>
      <p className="font-body text-body-md text-on-surface-variant">Mientras esté bloqueado, la agenda no ofrece ese consultorio ni deja reservarlo en ese tramo.</p>
      {message && <Alert tone="error">{message}</Alert>}
      <FormField label="Recurso" error={errors.resource_id}>
        {(controlProps) => (
          <Select
            {...controlProps}
            value={resourceId}
            onChange={setResourceId}
            placeholder="Elige un consultorio, quirófano o equipo"
            options={(resources.data ?? []).map((resource) => ({ value: resource.id, label: `${resource.name} · ${resource.type_label}` }))}
          />
        )}
      </FormField>
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        <FormField label="Desde el día" error={errors.starts_on}>
          {(controlProps) => <Input {...controlProps} type="date" value={startsOn} onChange={(event) => setStartsOn(event.target.value)} />}
        </FormField>
        <FormField label="A las" error={errors.starts_time}>
          {(controlProps) => <Input {...controlProps} type="time" value={startsTime} onChange={(event) => setStartsTime(event.target.value)} />}
        </FormField>
        <FormField label="Hasta el día" error={errors.ends_on}>
          {(controlProps) => <Input {...controlProps} type="date" min={startsOn} value={endsOn} onChange={(event) => setEndsOn(event.target.value)} />}
        </FormField>
        <FormField label="Hasta las" error={errors.ends_time}>
          {(controlProps) => <Input {...controlProps} type="time" value={endsTime} onChange={(event) => setEndsTime(event.target.value)} />}
        </FormField>
      </div>
      <FormField label="Motivo" hint="Lo ve quien intente agendar. Por ejemplo: mantenimiento del aire acondicionado." error={errors.reason}>
        {(controlProps) => <Input {...controlProps} value={reason} onChange={(event) => setReason(event.target.value)} />}
      </FormField>
      <div className="flex flex-wrap justify-between gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || pending}>
          Bloquear
        </Button>
      </div>
    </form>
  )
}

const STATE: Record<'current' | 'upcoming' | 'removed', { label: string; tone: 'warning' | 'success' | 'neutral' }> = {
  current: { label: 'En curso', tone: 'warning' },
  upcoming: { label: 'Programado', tone: 'success' },
  removed: { label: 'Quitado', tone: 'neutral' },
}

function stateOf(block: ResourceBlock): keyof typeof STATE {
  if (block.status === 'cancelled') return 'removed'
  return block.is_current ? 'current' : 'upcoming'
}

/** Cuándo un consultorio, quirófano o equipo no se puede usar: mantenimiento, limpieza profunda, equipo averiado. */
export function BlocksPanel() {
  const canManage = usePermissions().can('scheduling.resource_block.manage')
  const [history, setHistory] = useState(false)
  const blocks = useResourceBlocks(history)
  const mutations = useResourceBlockMutations()
  const [creating, setCreating] = useState(false)

  const close = () => {
    mutations.create.reset()
    setCreating(false)
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <p className="font-body text-body-md text-on-surface-variant">Tramos en los que un recurso no se puede reservar de esta sede.</p>
        {canManage && (
          <Button
            onClick={() => {
              mutations.create.reset()
              setCreating(true)
            }}
          >
            Nuevo bloqueo
          </Button>
        )}
      </header>

      {creating && (
        <Modal label="Nuevo bloqueo" onClose={close}>
          <BlockForm pending={mutations.create.isPending} error={mutations.create.error} onCancel={close} onSubmit={(input) => mutations.create.mutate(input, { onSuccess: close })} />
        </Modal>
      )}

      <CheckboxField label="Ver también los bloqueos quitados" checked={history} onChange={(event) => setHistory(event.target.checked)} />

      {blocks.isPending ? (
        <Spinner />
      ) : (blocks.data ?? []).length === 0 ? (
        <p className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center font-body text-body-md text-on-surface-variant">
          No hay bloqueos. Todos los recursos se pueden reservar.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
          <table className="w-full text-left font-body text-body-md">
            <caption className="sr-only">Bloqueos de recursos</caption>
            <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm">Recurso</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Desde</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Hasta</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Motivo</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Estado</th>
                {canManage && (
                  <th scope="col" className="px-gutter-md py-gutter-sm">
                    <span className="sr-only">Acciones</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {(blocks.data ?? []).map((block) => {
                const state = STATE[stateOf(block)]
                return (
                  <tr key={block.id}>
                    <td className="px-gutter-md py-gutter-sm text-on-surface">{block.resource.name}</td>
                    <td className="px-gutter-md py-gutter-sm tabular-nums">{when(block.starts_on, block.starts_time)}</td>
                    <td className="px-gutter-md py-gutter-sm tabular-nums">{when(block.ends_on, block.ends_time)}</td>
                    <td className="px-gutter-md py-gutter-sm">{block.reason}</td>
                    <td className="px-gutter-md py-gutter-sm">
                      <Badge tone={state.tone}>{state.label}</Badge>
                    </td>
                    {canManage && (
                      <td className="px-gutter-md py-gutter-xs text-right">
                        {block.status === 'active' && (
                          <Button variant="ghost" size="sm" aria-label={`Quitar el bloqueo de ${block.resource.name}`} disabled={mutations.remove.isPending} onClick={() => mutations.remove.mutate(block)}>
                            Quitar
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {mutations.remove.isError && <Alert tone="error">{formMessage(mutations.remove.error) ?? 'No se pudo quitar el bloqueo.'}</Alert>}
      <p className="font-label text-label-md text-on-surface-variant">
        Bloquear no cancela las citas que ya estaban: se avisa a la administración en la bandeja para reubicarlas.
      </p>
    </div>
  )
}
