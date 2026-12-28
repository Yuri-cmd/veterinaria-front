import { useState } from 'react'
import { fieldErrors } from '../../../shared/api'
import { AlertLevelBadge } from '../../../shared/patients'
import { Alert, Badge, Button, Spinner } from '../../../shared/ui'
import { bookingMessage, useFreedSlot, useWaitingMutations, type FreedSlot, type WaitingEntry } from '../api'
import { formatDayMonth, formatLong } from '../dates'
import { TIME_OF_DAY_LABEL } from '../labels'

interface FreedSlotPanelProps {
  appointmentId: string
  canManage: boolean
  onClose: () => void
  /** Se agendó a alguien en ese horario: la agenda salta a ese día. */
  onBooked: (date: string) => void
}

function preference(entry: WaitingEntry): string {
  const range = entry.preferred_to ? `del ${formatDayMonth(entry.preferred_from)} al ${formatDayMonth(entry.preferred_to)}` : `desde el ${formatDayMonth(entry.preferred_from)}`
  return `${range} · ${TIME_OF_DAY_LABEL[entry.time_of_day]}`
}

function slotSummary(slot: FreedSlot['slot']): string {
  const where = [slot.resource?.name, slot.staff?.name].filter(Boolean).join(' · ')
  return `${slot.service.name ?? 'Servicio'} · ${formatLong(slot.date)} · ${slot.start_time} a ${slot.end_time}${where ? ` · ${where}` : ''}`
}

function OfferForm({ entry, slot, onBack, onBooked }: { entry: WaitingEntry; slot: FreedSlot['slot']; onBack: () => void; onBooked: (date: string) => void }) {
  const { book } = useWaitingMutations()
  const [confirmed, setConfirmed] = useState(false)
  const errors = fieldErrors(book.error)
  const general = bookingMessage(book.error) ?? Object.values(errors)[0]

  return (
    <form
      aria-label={`Ofrecer el horario a ${entry.patient.name ?? 'paciente'}`}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        book.mutate(
          { id: entry.id, lockVersion: entry.lock_version, date: slot.date, startTime: slot.start_time, staffId: slot.staff?.id, resourceId: slot.resource?.id, confirm: confirmed, freedFrom: slot.appointment_id },
          { onSuccess: (created) => onBooked(created.date) },
        )
      }}
      className="flex flex-col gap-gutter-md rounded-md border border-outline-variant bg-surface-container-low p-gutter-md"
    >
      <p className="font-body text-body-md text-on-surface">
        Llama al tutor de <strong>{entry.patient.name}</strong> ({entry.client.name}) y ofrécele este horario. Si acepta, agéndalo aquí.
      </p>
      <label className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface">
        <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="h-4 w-4 accent-primary" />
        El tutor ya confirmó que viene
      </label>
      {general && <Alert tone="error">{general}</Alert>}
      <div className="flex items-center justify-between gap-gutter-md">
        <Button variant="secondary" onClick={onBack}>
          Volver
        </Button>
        <Button type="submit" disabled={book.isPending}>
          {book.isPending ? 'Agendando…' : `Agendar a ${entry.patient.name ?? 'paciente'}`}
        </Button>
      </div>
    </form>
  )
}

/** Ofrece el horario que dejó una cita cancelada a quienes esperan un turno parecido. Se abre desde la tarea de la bandeja. */
export function FreedSlotPanel({ appointmentId, canManage, onClose, onBooked }: FreedSlotPanelProps) {
  const freed = useFreedSlot(appointmentId)
  const [offering, setOffering] = useState<string | null>(null)

  return (
    <div className="flex w-full max-w-3xl flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl">
      <header className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-md text-on-surface">Horario liberado</h2>
        <p className="font-body text-body-md text-on-surface-variant">Una cita se canceló. Ofrece el horario a quien espera un turno parecido.</p>
      </header>

      {freed.isLoading ? (
        <Spinner />
      ) : freed.isError || !freed.data ? (
        <Alert tone="error">No se pudo cargar el horario. Puede que la cita ya no esté cancelada.</Alert>
      ) : (
        <>
          <p className="rounded-md bg-surface-container-low px-gutter-md py-gutter-sm font-title text-title-md text-on-surface">{slotSummary(freed.data.slot)}</p>
          {!freed.data.slot.free && <Alert tone="info">Este horario ya se ocupó, quedó bloqueado o ya pasó, así que no se puede ofrecer.</Alert>}

          {freed.data.entries.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">Nadie en la lista de espera coincide con este servicio, día y momento del día.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-outline-variant rounded-md border border-outline-variant">
              {freed.data.entries.map((entry) => (
                <li key={entry.id} className="flex flex-col gap-gutter-sm px-gutter-md py-gutter-sm">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                    <div className="flex min-w-0 flex-col gap-gutter-xs">
                      <span className="flex flex-wrap items-center gap-gutter-xs font-title text-title-md text-on-surface">
                        {entry.patient.name} <AlertLevelBadge level={entry.patient.alert_level} />
                        {entry.priority === 'urgent' && <Badge tone="danger">Urgente</Badge>}
                      </span>
                      <span className="font-body text-body-md text-on-surface-variant">
                        {entry.client.name} · {preference(entry)}
                      </span>
                    </div>
                    {canManage && freed.data.slot.free && offering !== entry.id && <Button onClick={() => setOffering(entry.id)}>Ofrecer este horario</Button>}
                  </div>
                  {offering === entry.id && <OfferForm entry={entry} slot={freed.data.slot} onBack={() => setOffering(null)} onBooked={onBooked} />}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <div className="flex justify-end">
        <Button variant="secondary" onClick={onClose}>
          Cerrar
        </Button>
      </div>
    </div>
  )
}
