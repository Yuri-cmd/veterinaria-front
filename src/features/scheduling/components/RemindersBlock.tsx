import { Alert, Badge, Button, Spinner, type BadgeTone } from '../../../shared/ui'
import { bookingMessage, useReminders, useSendReminder, type Appointment, type ReminderStatus } from '../api'

const TONE: Record<ReminderStatus, BadgeTone> = { queued: 'warning', sent: 'success', failed: 'danger', suppressed: 'neutral', cancelled: 'neutral' }

const when = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function stamp(iso: string | null): string | null {
  return iso ? when.format(new Date(iso)).replace('.', '') : null
}

interface RemindersBlockProps {
  appointment: Appointment
  canManage: boolean
}

/** Recordatorios por correo de una cita: cuáles salieron, cuáles no y por qué, y el envío manual. */
export function RemindersBlock({ appointment, canManage }: RemindersBlockProps) {
  const reminders = useReminders(appointment.id)
  const send = useSendReminder(appointment.id)
  const items = reminders.data ?? []
  // Solo se recuerda una cita viva: pendiente o confirmada.
  const active = appointment.status === 'pending' || appointment.status === 'confirmed'

  return (
    <section aria-label="Recordatorios" className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant p-gutter-md">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <h3 className="font-title text-title-md text-on-surface">Recordatorios</h3>
        {canManage && active && (
          <Button size="sm" variant="secondary" disabled={send.isPending} onClick={() => send.mutate()}>
            {send.isPending ? 'Enviando…' : 'Enviar recordatorio ahora'}
          </Button>
        )}
      </header>

      {reminders.isLoading ? (
        <Spinner />
      ) : items.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">
          {active ? 'Todavía no se envió ninguno. Se envía solo por correo el día anterior, en horario de atención.' : 'Esta cita no recibe recordatorios.'}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-outline-variant">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-gutter-sm py-gutter-xs">
              <span className="flex flex-col">
                <span className="font-body text-body-md text-on-surface">
                  {item.channel_label}
                  {item.to ? ` a ${item.to}` : ''}
                  {item.is_manual ? ' · enviado a mano' : ''}
                </span>
                <span className="font-body text-label-md text-on-surface-variant">
                  {item.status === 'sent' && stamp(item.sent_at) ? `Enviado el ${stamp(item.sent_at)}` : null}
                  {item.status === 'queued' && item.next_attempt_at ? `Se enviará desde el ${stamp(item.next_attempt_at)}` : null}
                  {item.status === 'queued' && !item.next_attempt_at ? 'En cola' : null}
                  {item.reason && item.status !== 'sent' ? ` ${item.reason}` : null}
                </span>
              </span>
              <Badge tone={TONE[item.status]}>{item.status_label}</Badge>
            </li>
          ))}
        </ul>
      )}
      {send.isError && <Alert tone="error">{bookingMessage(send.error) ?? 'No se pudo enviar el recordatorio.'}</Alert>}
    </section>
  )
}
