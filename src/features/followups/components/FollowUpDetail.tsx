import { useState } from 'react'
import { AttachmentsSection } from '../../../shared/attachments'
import { usePermissions } from '../../../shared/auth'
import { Alert, Button, FormField, Input, Select, Spinner, Textarea } from '../../../shared/ui'
import { followUpMessage, useFollowUp, useFollowUpMutations, type FollowUpEvent } from '../api'
import { showDate, showMoment, todayInClinic } from '../dates'

const CHANNELS = [
  { value: 'phone', label: 'Teléfono' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'email', label: 'Correo' },
  { value: 'in_person', label: 'En persona' },
]
const RESULTS = [
  { value: '', label: 'Elige cómo terminó' },
  { value: 'resolved', label: 'Control completado' },
  { value: 'new_appointment', label: 'Se agendó una nueva cita' },
  { value: 'needs_review', label: 'Pasa a revisión médica' },
  { value: 'lost', label: 'No se logró contactar' },
  { value: 'cancelled', label: 'Ya no corresponde' },
]

const KIND_TEXT: Record<FollowUpEvent['kind'], string> = {
  contact: 'Contacto',
  message: 'Mensaje',
  assessment: 'Evaluación profesional',
  note: 'Nota',
  rescheduled: 'Reprogramado',
  closed: 'Cerrado',
}

const describe = (event: FollowUpEvent) =>
  [KIND_TEXT[event.kind], CHANNELS.find((item) => item.value === event.channel)?.label, event.delivery, event.reached === null ? null : event.reached ? 'respondió' : 'sin respuesta'].filter(Boolean).join(' · ')

type Action = 'contact' | 'message' | 'send' | 'assessment' | 'reschedule' | 'close'

export function FollowUpDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { can } = usePermissions()
  const followUp = useFollowUp(id)
  const { record, message, reschedule, close } = useFollowUpMutations()
  const [action, setAction] = useState<Action | null>(null)
  const [channel, setChannel] = useState('phone')
  const [reached, setReached] = useState('yes')
  const [note, setNote] = useState('')
  const [dueOn, setDueOn] = useState('')
  const [result, setResult] = useState('')
  const data = followUp.data

  if (!data) return followUp.isError ? <Alert tone="error">No se pudo cargar el seguimiento.</Alert> : <Spinner />

  const open = (next: Action) => {
    setAction(next)
    setNote(next === 'send' ? `Queremos saber cómo sigue ${data.patient.name}. Respóndenos o llámanos cuando puedas.` : '')
    message.reset()
    record.reset()
    reschedule.reset()
    close.reset()
  }
  const done = { onSuccess: () => setAction(null) }
  const submit = () => {
    if (action === 'send') message.mutate({ id, message: note.trim() }, done)
    else if (action === 'reschedule') reschedule.mutate({ id, due_on: dueOn, reason: note }, done)
    else if (action === 'close') close.mutate({ id, result, note }, done)
    else if (action) record.mutate({ id, kind: action, channel: action === 'assessment' ? null : channel, reached: action === 'contact' ? reached === 'yes' : null, note: note || null }, done)
  }
  const failed = [record, message, reschedule, close].find((mutation) => mutation.isError)
  const incomplete = (action === 'send' && note.trim().length < 10) || (action === 'assessment' && note.trim() === '') || (action === 'reschedule' && (dueOn === '' || note.trim().length < 5)) || (action === 'close' && (result === '' || note.trim().length < 5))
  const noteLabel = { contact: 'Qué dijo el tutor', message: 'Qué se envió (opcional)', send: 'Mensaje para el titular', assessment: 'Tu evaluación', reschedule: 'Por qué se cambia', close: 'Cómo terminó' }

  return (
    <div className="flex w-full max-w-2xl flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <header className="flex flex-col gap-gutter-xs">
        <h2 className="font-title text-title-lg text-on-surface">
          {data.patient.name} · {data.type_label}
        </h2>
        <p className="font-body text-body-md text-on-surface">{data.reason}</p>
        <p className="font-body text-body-md text-on-surface-variant">
          Para el {showDate(data.due_on)}
          {data.result_label ? ` · ${data.result_label}` : ''}
        </p>
      </header>

      {data.events && data.events.length > 0 && (
        <ul aria-label="Historial del seguimiento" className="flex flex-col gap-gutter-sm">
          {data.events.map((event) => (
            <li key={event.id} className="border-l-2 border-outline-variant pl-gutter-md">
              <p className="font-label text-label-lg text-on-surface">{describe(event)}</p>
              {event.note && <p className="font-body text-body-md text-on-surface">{event.note}</p>}
              <p className="font-body text-body-md text-on-surface-variant">
                {showMoment(event.created_at)} · {event.author}
              </p>
            </li>
          ))}
        </ul>
      )}

      {data.status === 'pending' && can('followup.record.manage') && (
        <div className="flex flex-wrap gap-gutter-sm">
          <Button variant="secondary" size="sm" onClick={() => open('contact')}>Registrar contacto</Button>
          <Button variant="secondary" size="sm" onClick={() => open('send')}>Enviar correo</Button>
          <Button variant="secondary" size="sm" onClick={() => open('message')}>Anotar mensaje enviado</Button>
          {can('clinical.encounter.edit') && <Button variant="secondary" size="sm" onClick={() => open('assessment')}>Evaluación</Button>}
          <Button variant="ghost" size="sm" onClick={() => open('reschedule')}>Reprogramar</Button>
          <Button size="sm" onClick={() => open('close')}>Cerrar seguimiento</Button>
        </div>
      )}

      {action && data.status === 'pending' && (
        <div className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant p-gutter-md">
          {(action === 'contact' || action === 'message') && <Select aria-label="Medio" options={CHANNELS} value={channel} onChange={setChannel} />}
          {action === 'contact' && <Select aria-label="¿Respondió?" options={[{ value: 'yes', label: 'Sí respondió' }, { value: 'no', label: 'No respondió' }]} value={reached} onChange={setReached} />}
          {action === 'reschedule' && <FormField label="Nueva fecha">{(props) => <Input {...props} type="date" min={todayInClinic()} value={dueOn} onChange={(event) => setDueOn(event.target.value)} />}</FormField>}
          {action === 'close' && <Select aria-label="Resultado" options={RESULTS} value={result} onChange={setResult} />}
          {action === 'send' &&
            (data.recipient?.blocked ? (
              <Alert tone="info">{data.recipient.blocked}</Alert>
            ) : (
              <p className="font-body text-body-md text-on-surface-variant">
                Para {data.recipient?.name} ({data.recipient?.email}). El saludo y la firma de la clínica se añaden solos. El correo no está verificado: no escribas diagnósticos ni resultados.
              </p>
            ))}
          <FormField label={noteLabel[action]}>{(props) => <Textarea {...props} rows={3} value={note} onChange={(event) => setNote(event.target.value)} />}</FormField>
          {failed && <Alert tone="error">{followUpMessage(failed.error)}</Alert>}
          <div className="flex justify-end gap-gutter-sm">
            <Button variant="ghost" size="sm" onClick={() => setAction(null)}>Descartar</Button>
            <Button size="sm" disabled={incomplete || (action === 'send' && Boolean(data.recipient?.blocked)) || message.isPending || record.isPending || reschedule.isPending || close.isPending} onClick={submit}>{action === 'send' ? 'Enviar' : 'Guardar'}</Button>
          </div>
        </div>
      )}

      {can('clinical.encounter.view') && <AttachmentsSection patientId={data.patient.id} followUpId={id} />}

      <div className="flex justify-end">
        <Button variant="secondary" onClick={onClose}>
          Volver a la lista
        </Button>
      </div>
    </div>
  )
}
