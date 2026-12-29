import { useState } from 'react'
import { usePermissions } from '../../../shared/auth'
import { Alert, Button, Modal, Spinner } from '../../../shared/ui'
import { useAdmissions, type Admission } from '../api'
import { useQueueRealtime } from '../realtime'
import { AdmissionCard } from '../components/AdmissionCard'
import { AdmissionDetail } from '../components/AdmissionDetail'
import { ArrivalForm } from '../components/ArrivalForm'
import { BlankTriageButton } from '../components/BlankTriageButton'

type Mode = { kind: 'none' } | { kind: 'arrive' } | { kind: 'detail'; id: string }

const LANES: { key: string; title: string; hint: string; match: (admission: Admission) => boolean }[] = [
  { key: 'waiting', title: 'En espera', hint: 'Llegaron y esperan triaje o atención.', match: (a) => a.status === 'waiting' || a.status === 'waiting_care' },
  { key: 'triage', title: 'En triaje', hint: 'Se les está evaluando.', match: (a) => a.status === 'in_triage' },
  { key: 'care', title: 'En atención', hint: 'Ya están con el profesional.', match: (a) => a.status === 'in_care' },
  { key: 'done', title: 'Finalizadas', hint: 'Atendidas o canceladas hoy.', match: (a) => a.status === 'done' || a.status === 'cancelled' },
]

/** Cola de la sede: quién llegó, quién espera y quién está en atención. Se actualiza sola. */
export function AdmissionPage() {
  const { can } = usePermissions()
  const canArrive = can('admission.admission.manage')
  const live = useQueueRealtime()
  const queue = useAdmissions(live)
  const [mode, setMode] = useState<Mode>({ kind: 'none' })
  const close = () => setMode({ kind: 'none' })
  const items = queue.data ?? []

  return (
    <section aria-labelledby="admission-title" className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 id="admission-title" className="font-headline text-headline-lg text-on-surface">
            Admisión
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">Quién llegó, quién espera y quién está en atención en esta sede.</p>
        </div>
        <div className="flex flex-wrap gap-gutter-sm">
          <BlankTriageButton />
          {canArrive && <Button onClick={() => setMode({ kind: 'arrive' })}>Registrar llegada</Button>}
        </div>
      </header>

      {mode.kind === 'arrive' && (
        <Modal label="Registrar llegada" onClose={close}>
          <ArrivalForm onDone={close} onCancel={close} />
        </Modal>
      )}
      {mode.kind === 'detail' && (
        <Modal label="Admisión" onClose={close}>
          <AdmissionDetail id={mode.id} onClose={close} />
        </Modal>
      )}

      {queue.isError && <Alert tone="error">No se pudo cargar la cola. Inténtalo de nuevo.</Alert>}
      {queue.isLoading ? (
        <Spinner />
      ) : (
        <div className="grid items-start gap-gutter-md md:grid-cols-2 xl:grid-cols-4">
          {LANES.map((lane) => {
            const rows = items.filter(lane.match)
            return (
              <section key={lane.key} aria-label={lane.title} className="flex flex-col gap-gutter-sm rounded-lg bg-surface-container-low p-gutter-md">
                <header className="flex flex-col">
                  <h2 className="flex items-center justify-between font-title text-title-md text-on-surface">
                    {lane.title}
                    <span className="rounded-full bg-surface-container px-2 font-label text-label-md text-on-surface-variant tabular-nums">{rows.length}</span>
                  </h2>
                  <p className="font-label text-label-md text-on-surface-variant">{lane.hint}</p>
                </header>
                {rows.length === 0 ? (
                  <p className="py-gutter-md text-center font-body text-body-md text-on-surface-variant">Nadie por ahora.</p>
                ) : (
                  <ul className="flex flex-col gap-gutter-sm">
                    {rows.map((admission) => (
                      <li key={admission.id}>
                        <AdmissionCard admission={admission} onOpen={() => setMode({ kind: 'detail', id: admission.id })} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}
    </section>
  )
}
