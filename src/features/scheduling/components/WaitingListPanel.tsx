import { useState } from 'react'
import { AlertLevelBadge } from '../../../shared/patients'
import { Alert, Badge, Button, Spinner, Textarea } from '../../../shared/ui'
import { useWaitingList, useWaitingMutations, type WaitingEntry } from '../api'
import { formatDayMonth } from '../dates'
import { TIME_OF_DAY_LABEL } from '../labels'
import { AddWaitingForm, BookWaitingForm } from './WaitingForms'

interface WaitingListPanelProps {
  canManage: boolean
  onClose: () => void
  /** Se agendó a alguien desde la lista: la agenda salta a ese día. */
  onBooked: (date: string) => void
}

type Step = { kind: 'list' } | { kind: 'add' } | { kind: 'book'; entry: WaitingEntry } | { kind: 'remove'; entry: WaitingEntry }

function preference(entry: WaitingEntry): string {
  const range = entry.preferred_to ? `del ${formatDayMonth(entry.preferred_from)} al ${formatDayMonth(entry.preferred_to)}` : `desde el ${formatDayMonth(entry.preferred_from)}`
  return `${range} · ${TIME_OF_DAY_LABEL[entry.time_of_day]}`
}

/** Lista de espera: quién quiere cita y aún no hay horario. Desde aquí se agenda cuando se libera un turno. */
export function WaitingListPanel({ canManage, onClose, onBooked }: WaitingListPanelProps) {
  const list = useWaitingList('waiting')
  const [step, setStep] = useState<Step>({ kind: 'list' })
  const entries = list.data ?? []
  const back = () => setStep({ kind: 'list' })

  return (
    <div className="flex w-full max-w-3xl flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-headline-md text-on-surface">Lista de espera</h2>
          <p className="font-body text-body-md text-on-surface-variant">Pacientes que quieren cita y todavía no tienen horario. Los urgentes salen primero.</p>
        </div>
        {step.kind === 'list' && canManage && <Button onClick={() => setStep({ kind: 'add' })}>Agregar a la lista</Button>}
      </header>

      {step.kind === 'add' && <AddWaitingForm onDone={back} onCancel={back} />}
      {step.kind === 'book' && <BookWaitingForm entry={step.entry} onCancel={back} onDone={onBooked} />}
      {step.kind === 'remove' && <RemoveForm entry={step.entry} onDone={back} onCancel={back} />}

      {step.kind === 'list' && (
        <>
          {list.isError && <Alert tone="error">No se pudo cargar la lista de espera. Inténtalo de nuevo.</Alert>}
          {list.isLoading ? (
            <Spinner />
          ) : entries.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">No hay nadie en la lista de espera.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-outline-variant rounded-md border border-outline-variant">
              {entries.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm">
                  <div className="flex min-w-0 flex-col gap-gutter-xs">
                    <span className="flex flex-wrap items-center gap-gutter-xs font-title text-title-md text-on-surface">
                      {entry.patient.name} <AlertLevelBadge level={entry.patient.alert_level} />
                      {entry.priority === 'urgent' && <Badge tone="danger">Urgente</Badge>}
                    </span>
                    <span className="font-body text-body-md text-on-surface-variant">
                      {entry.service.name} · Tutor: {entry.client.name}
                      {entry.staff ? ` · Con ${entry.staff.name}` : ''}
                    </span>
                    <span className="font-body text-label-md text-on-surface-variant">Le sirve {preference(entry)}</span>
                    {entry.notes && <span className="font-body text-label-md text-on-surface-variant">{entry.notes}</span>}
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-gutter-sm">
                      <Button size="sm" aria-label={`Agendar a ${entry.patient.name}`} onClick={() => setStep({ kind: 'book', entry })}>
                        Agendar
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={`Quitar a ${entry.patient.name} de la lista`} onClick={() => setStep({ kind: 'remove', entry })}>
                        Quitar
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          <footer className="flex justify-end">
            <Button variant="secondary" onClick={onClose}>
              Cerrar
            </Button>
          </footer>
        </>
      )}
    </div>
  )
}

function RemoveForm({ entry, onDone, onCancel }: { entry: WaitingEntry; onDone: () => void; onCancel: () => void }) {
  const { cancel } = useWaitingMutations()
  const [note, setNote] = useState('')

  return (
    <form
      aria-label={`Quitar a ${entry.patient.name} de la lista`}
      onSubmit={(event) => {
        event.preventDefault()
        cancel.mutate({ id: entry.id, lockVersion: entry.lock_version, note: note.trim() || undefined }, { onSuccess: onDone })
      }}
      className="flex flex-col gap-gutter-md"
    >
      <p className="font-body text-body-md text-on-surface">
        ¿Quitar a {entry.patient.name} de la lista de espera? Queda registrado y no se borra.
      </p>
      <label className="flex flex-col gap-gutter-xs font-label text-label-lg text-on-surface">
        Motivo (opcional)
        <Textarea rows={2} maxLength={250} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      {cancel.isError && <Alert tone="error">No se pudo quitar de la lista. Actualiza y vuelve a intentar.</Alert>}
      <footer className="flex items-center justify-between gap-gutter-md">
        <Button variant="secondary" onClick={onCancel}>
          Volver
        </Button>
        <Button type="submit" disabled={cancel.isPending}>
          {cancel.isPending ? 'Quitando…' : 'Quitar de la lista'}
        </Button>
      </footer>
    </form>
  )
}
