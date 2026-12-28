import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { roleName, usePermissions } from '../../../shared/auth'
import { ApiError } from '../../../shared/api'
import { Alert, Badge, Button, FormField, Input, Spinner } from '../../../shared/ui'
import { useInboxTasks, useTaskAction, type InboxTask, type TaskListStatus } from '../api'
import { PRIORITY, STATUS, dueLabel, momentLabel } from '../model/labels'

function actionError(error: unknown): string | null {
  if (!error) {
    return null
  }
  if (error instanceof ApiError && error.status === 409) {
    return 'Otra persona ya actualizó esta tarea. La lista muestra su estado actual.'
  }
  if (error instanceof ApiError && error.status === 404) {
    return 'Esta tarea ya no está en tu bandeja.'
  }

  return 'No pudimos actualizar la tarea. Inténtalo de nuevo.'
}

function CancelForm({ task, pending, onCancel, onSubmit }: { task: InboxTask; pending: boolean; onCancel: () => void; onSubmit: (note: string) => void }) {
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | undefined>()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (note.trim().length < 3) {
      setError('Indica por qué se cancela la tarea.')
      return
    }
    onSubmit(note.trim())
  }

  return (
    <form noValidate aria-label={`Cancelar: ${task.title}`} onSubmit={submit} className="flex w-full max-w-md flex-col gap-gutter-sm">
      <FormField label="Motivo de la cancelación" error={error}>
        {(control) => <Input {...control} value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} />}
      </FormField>
      <div className="flex gap-gutter-sm">
        <Button type="submit" variant="danger" disabled={pending}>
          Cancelar tarea
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Volver
        </Button>
      </div>
    </form>
  )
}

/** Tareas de la bandeja. Pendientes: urgentes y vencidas primero. */
export function TaskList({ status, timeZone }: { status: TaskListStatus; timeZone: string }) {
  const tasks = useInboxTasks(status)
  const act = useTaskAction()
  const permissions = usePermissions()
  const canOfferSlots = permissions.can('scheduling.appointment.manage')
  const canReviewPrivacy = permissions.can('privacy.request.view')
  const [cancelling, setCancelling] = useState<string | null>(null)

  if (tasks.isPending) {
    return <Spinner label="Cargando tareas…" />
  }
  if (tasks.isError) {
    return <Alert tone="error">No pudimos cargar las tareas. Recarga la página e inténtalo de nuevo.</Alert>
  }
  if (tasks.data.length === 0) {
    return (
      <p className="font-body text-body-md text-on-surface-variant">
        {status === 'pending' ? 'No tienes tareas pendientes.' : 'Aún no hay tareas cerradas.'}
      </p>
    )
  }
  const error = actionError(act.error)

  return (
    <div className="flex flex-col gap-gutter-sm">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <ul className="flex flex-col divide-y divide-outline-variant">
        {tasks.data.map((task) => (
          <li key={task.id} className="flex flex-col gap-gutter-sm py-gutter-md">
            <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <Badge tone={PRIORITY[task.priority].tone}>{PRIORITY[task.priority].label}</Badge>
                  {task.status === 'in_progress' ? <Badge tone="success">En curso</Badge> : null}
                  <span className="font-title text-title-md text-on-surface">{task.title}</span>
                </div>
                {task.description ? <p className="font-body text-body-md text-on-surface-variant">{task.description}</p> : null}
                <span className="font-label text-label-md text-on-surface-variant">
                  {task.assignee_role ? `Para el rol ${roleName(task.assignee_role)}` : 'Asignada a ti'}
                  {status === 'pending' && task.due_at ? (
                    <span className={task.overdue ? 'text-error' : undefined}> · {dueLabel(task.due_at, task.overdue, timeZone)}</span>
                  ) : null}
                  {status === 'closed' ? ` · ${STATUS[task.status]}${task.completed_at ? ` el ${momentLabel(task.completed_at, timeZone)}` : ''}` : null}
                </span>
              </div>
              {status === 'pending' && cancelling !== task.id ? (
                <div className="flex shrink-0 flex-wrap gap-gutter-sm">
                  {task.type === 'scheduling.waitlist' && task.subject_id && canOfferSlots ? (
                    <Link
                      to={`/agenda?horario=${task.subject_id}`}
                      aria-label={`Ofrecer el horario: ${task.title}`}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-base bg-primary px-gutter-md py-gutter-sm font-label text-label-lg text-on-primary hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      Ofrecer el horario
                    </Link>
                  ) : null}
                  {task.type === 'privacy.request' && task.subject_id && canReviewPrivacy ? (
                    <Link
                      to={`/privacidad?solicitud=${task.subject_id}`}
                      aria-label={`Ver la solicitud: ${task.title}`}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-base bg-primary px-gutter-md py-gutter-sm font-label text-label-lg text-on-primary hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      Ver la solicitud
                    </Link>
                  ) : null}
                  {task.status === 'open' ? (
                    <Button variant="secondary" aria-label={`Tomar: ${task.title}`} disabled={act.isPending} onClick={() => act.mutate({ task, action: 'start' })}>
                      Tomar
                    </Button>
                  ) : null}
                  <Button aria-label={`Marcar como hecha: ${task.title}`} disabled={act.isPending} onClick={() => act.mutate({ task, action: 'complete' })}>
                    Hecha
                  </Button>
                  <Button
                    variant="secondary"
                    aria-label={`Cancelar: ${task.title}`}
                    disabled={act.isPending}
                    onClick={() => {
                      act.reset()
                      setCancelling(task.id)
                    }}
                  >
                    Cancelar
                  </Button>
                </div>
              ) : null}
            </div>
            {cancelling === task.id ? (
              <CancelForm
                task={task}
                pending={act.isPending}
                onCancel={() => setCancelling(null)}
                onSubmit={(note) => act.mutate({ task, action: 'cancel', note }, { onSuccess: () => setCancelling(null) })}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  )
}
