import { useState } from 'react'
import { useSession } from '../../../shared/auth'
import { cn } from '../../../shared/lib/cn'
import type { TaskListStatus } from '../api'
import { AlertList } from '../components/AlertList'
import { TaskList } from '../components/TaskList'

const TABS: { value: TaskListStatus; label: string }[] = [
  { value: 'pending', label: 'Pendientes' },
  { value: 'closed', label: 'Cerradas' },
]

/** Bandeja de trabajo: alertas y tareas de la persona y de sus roles, en la sede activa. */
export function InboxPage() {
  const { data: user } = useSession()
  const timeZone = user?.organization?.timezone ?? 'America/Lima'
  const [status, setStatus] = useState<TaskListStatus>('pending')

  return (
    <>
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-on-surface">Bandeja de trabajo</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Alertas y tareas asignadas a ti o a tu rol en esta sede. Los módulos clínicos las irán generando.
        </p>
      </header>

      <section aria-labelledby="alertas-titulo" className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
        <h2 id="alertas-titulo" className="font-title text-title-lg text-on-surface">
          Alertas
        </h2>
        <AlertList timeZone={timeZone} />
      </section>

      <section aria-labelledby="tareas-titulo" className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
        <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
          <h2 id="tareas-titulo" className="font-title text-title-lg text-on-surface">
            Tareas
          </h2>
          <div role="tablist" aria-label="Estado de las tareas" className="flex gap-gutter-xs">
            {TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={status === tab.value}
                onClick={() => setStatus(tab.value)}
                className={cn(
                  'rounded-full px-gutter-md py-gutter-xs font-label text-label-md',
                  status === tab.value ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <TaskList status={status} timeZone={timeZone} />
      </section>
    </>
  )
}
