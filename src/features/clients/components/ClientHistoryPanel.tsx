import { Link } from 'react-router'
import { useCatalog } from '../../../shared/catalogs'
import { Alert, Badge } from '../../../shared/ui'
import type { BadgeTone } from '../../../shared/ui'
import { useClientHistory, type ClientHistoryMessage, type ClientHistoryPet } from '../api'
import { CHANNEL_LABEL, LINK_STATUS_LABEL, MESSAGE_CHANNEL_LABEL, MESSAGE_TEMPLATE_LABEL, PET_RELATIONSHIP_LABEL, consentValue } from '../labels'

const stamp = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' })
const day = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' })

const APPOINTMENT_TONE: Record<string, BadgeTone> = { confirmed: 'success', in_service: 'success', done: 'neutral', cancelled: 'danger', no_show: 'danger', rescheduled: 'neutral' }
const MESSAGE_TONE: Record<ClientHistoryMessage['status'], BadgeTone> = { queued: 'warning', sent: 'success', failed: 'danger', suppressed: 'neutral', cancelled: 'neutral' }
const LINK_TONE: Record<ClientHistoryPet['link_status'], BadgeTone> = { active: 'success', scheduled: 'warning', ended: 'neutral' }

function Block({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-gutter-sm">
      <div className="flex flex-col gap-gutter-xs">
        <h4 className="font-title text-title-md text-on-surface">{title}</h4>
        {hint && <p className="font-label text-label-md text-on-surface-variant">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

const Empty = ({ children }: { children: string }) => <p className="font-body text-body-md text-on-surface-variant">{children}</p>
const List = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <ul aria-label={label} className="flex flex-col divide-y divide-outline-variant rounded border border-outline-variant">
    {children}
  </ul>
)

/** Lo que la clínica ha tenido con el cliente: mascotas, citas, avisos enviados y consentimientos. */
export function ClientHistoryPanel({ clientId }: { clientId: string }) {
  const history = useClientHistory(clientId, true)
  const species = useCatalog('species').data ?? []
  const speciesName = (code: string) => species.find((item) => item.code === code)?.name ?? code

  if (history.isPending) return <p className="font-body text-body-md text-on-surface-variant">Cargando el historial…</p>
  if (history.isError) return <Alert tone="error">No se pudo cargar el historial de este cliente.</Alert>
  const { pets, appointments, communications, consents, privacy_requests: privacyRequests } = history.data

  return (
    <div className="flex flex-col gap-gutter-xl">
      {pets !== null && (
        <Block title="Mascotas" hint="Las que tiene a su nombre y aquellas donde es responsable.">
          {pets.length === 0 ? (
            <Empty>Todavía no tiene mascotas registradas.</Empty>
          ) : (
            <List label="Mascotas del cliente">
              {pets.map((pet) => (
                <li key={pet.patient_id} className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm">
                  <span className="flex flex-col">
                    <Link to={`/pacientes?ficha=${pet.patient_id}`} className="font-title text-title-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">
                      {pet.name}
                    </Link>
                    <span className="font-label text-label-md text-on-surface-variant">
                      {pet.code} · {speciesName(pet.species)}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-gutter-sm">
                    <Badge tone={pet.is_primary ? 'success' : 'neutral'}>{pet.is_primary ? 'Titular' : (PET_RELATIONSHIP_LABEL[pet.relationship] ?? pet.relationship)}</Badge>
                    {!pet.is_primary && <Badge tone={LINK_TONE[pet.link_status]}>{LINK_STATUS_LABEL[pet.link_status]}</Badge>}
                  </span>
                </li>
              ))}
            </List>
          )}
        </Block>
      )}

      {appointments !== null && (
        <Block title="Citas recientes" hint="Las últimas 20, de las más nuevas a las más antiguas.">
          {appointments.length === 0 ? (
            <Empty>Todavía no tiene citas.</Empty>
          ) : (
            <List label="Citas del cliente">
              {appointments.map((appointment) => (
                <li key={appointment.id} className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm">
                  <span className="flex flex-col">
                    <span className="font-title text-title-md text-on-surface">
                      {appointment.patient}
                      {appointment.service ? ` · ${appointment.service}` : ''}
                    </span>
                    <span className="font-label text-label-md text-on-surface-variant">
                      {stamp.format(new Date(appointment.starts_at))} · {appointment.code}
                    </span>
                  </span>
                  <Badge tone={APPOINTMENT_TONE[appointment.status] ?? 'warning'}>{appointment.status_label}</Badge>
                </li>
              ))}
            </List>
          )}
        </Block>
      )}

      <Block title="Avisos enviados" hint="Qué se le avisó, por dónde y si llegó a salir. No se muestra el texto del mensaje.">
        {communications.length === 0 ? (
          <Empty>Todavía no se le ha enviado ningún aviso.</Empty>
        ) : (
          <List label="Avisos al cliente">
            {communications.map((message) => (
              <li key={message.id} className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm">
                <span className="flex flex-col">
                  <span className="font-title text-title-md text-on-surface">{MESSAGE_TEMPLATE_LABEL[message.template] ?? message.template}</span>
                  <span className="font-label text-label-md text-on-surface-variant">
                    {MESSAGE_CHANNEL_LABEL[message.channel] ?? message.channel} · {message.at ? stamp.format(new Date(message.at)) : '—'}
                    {message.is_manual ? ' · Enviado a mano' : ''}
                    {message.reason ? ` · ${message.reason}` : ''}
                  </span>
                </span>
                <Badge tone={MESSAGE_TONE[message.status]}>{message.status_label}</Badge>
              </li>
            ))}
          </List>
        )}
      </Block>

      {privacyRequests !== null && (
        <Block title="Solicitudes de datos personales" hint="Cuando el cliente pidió ver, corregir, eliminar u oponerse al uso de sus datos.">
          {privacyRequests.length === 0 ? (
            <Empty>No ha hecho solicitudes sobre sus datos.</Empty>
          ) : (
            <List label="Solicitudes de datos del cliente">
                {privacyRequests.map((request) => (
                  <li key={request.id} className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm">
                    <span className="flex flex-col">
                      <Link to={`/privacidad?solicitud=${request.id}`} className="font-title text-title-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">
                        {request.code}
                      </Link>
                      <span className="font-label text-label-md text-on-surface-variant">{request.type_label.split(':')[0]} · Plazo {day.format(new Date(`${request.due_on}T12:00:00`))}</span>
                    </span>
                    <Badge tone={request.overdue ? 'danger' : request.status === 'fulfilled' ? 'success' : 'neutral'}>{request.overdue ? 'Vencida' : request.status_label}</Badge>
                  </li>
                ))}
            </List>
          )}
        </Block>
      )}

      <Block title="Consentimientos" hint="Lo que el cliente aceptó hoy y cada vez que cambió.">
        <p className="font-body text-body-md text-on-surface">
          {consents.current.operational_opt_in ? 'Recibe avisos de citas y resultados' : 'No recibe avisos de citas ni resultados'} ·{' '}
          {consents.current.marketing_opt_in
            ? `Acepta promociones${consents.current.marketing_opt_in_at ? ` (desde el ${day.format(new Date(consents.current.marketing_opt_in_at))})` : ''}`
            : 'No acepta promociones'}
          {consents.current.preferred_channel ? ` · Prefiere ${CHANNEL_LABEL[consents.current.preferred_channel as keyof typeof CHANNEL_LABEL] ?? consents.current.preferred_channel}` : ''}
        </p>
        {consents.changes.length > 0 && (
          <List label="Cambios de consentimiento">
            {consents.changes.map((change) => (
              <li key={change.at} className="flex flex-col gap-gutter-xs px-gutter-md py-gutter-sm">
                <span className="font-label text-label-md text-on-surface-variant">
                  {stamp.format(new Date(change.at.replace(' ', 'T') + 'Z'))}
                  {change.by ? ` · ${change.by}` : ''}
                </span>
                {change.changes.map((item) => (
                  <span key={item.field} className="font-body text-body-md text-on-surface">
                    {item.label}: {item.from === null ? consentValue(item.to) : `${consentValue(item.from)} → ${consentValue(item.to)}`}
                  </span>
                ))}
              </li>
            ))}
          </List>
        )}
      </Block>
    </div>
  )
}
