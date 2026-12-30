import { useState } from 'react'
import { FormField, Input, Select, Textarea } from '../../../shared/ui'
import { preventiveMessage, usePreventiveMutations, type Application, type Schedule } from '../api'
import { todayInClinic } from '../dates'
import { FormShell } from './FormShell'

const SEVERITIES = [
  { value: '', label: 'Elige la gravedad' },
  { value: 'mild', label: 'Leve' },
  { value: 'moderate', label: 'Moderada' },
  { value: 'severe', label: 'Grave' },
  { value: 'life_threatening', label: 'Puso en riesgo su vida' },
]

export function ReactionForm({ application, onDone }: { application: Application; onDone: () => void }) {
  const { react } = usePreventiveMutations()
  const [severity, setSeverity] = useState('')
  const [description, setDescription] = useState('')
  const [management, setManagement] = useState('')
  const [occurredOn, setOccurredOn] = useState(todayInClinic)

  return (
    <FormShell
      title={`Reacción a ${application.product_name}`}
      submitLabel="Guardar reacción"
      busy={react.isPending}
      disabled={severity === '' || description.trim().length < 5}
      error={react.isError ? preventiveMessage(react.error) : null}
      onCancel={onDone}
      onSubmit={() => react.mutate({ id: application.id, severity, description, management: management || null, occurred_on: occurredOn }, { onSuccess: onDone })}
    >
      <Select aria-label="Gravedad" options={SEVERITIES} value={severity} onChange={setSeverity} />
      <FormField label="Fecha de la reacción">{(props) => <Input {...props} type="date" min={application.applied_on} max={todayInClinic()} value={occurredOn} onChange={(event) => setOccurredOn(event.target.value)} />}</FormField>
      <FormField label="Qué le pasó">{(props) => <Textarea {...props} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />}</FormField>
      <FormField label="Cómo se manejó (opcional)">{(props) => <Textarea {...props} rows={2} value={management} onChange={(event) => setManagement(event.target.value)} />}</FormField>
    </FormShell>
  )
}

export function ConfirmForm({ schedule, onDone }: { schedule: Schedule; onDone: () => void }) {
  const { confirm } = usePreventiveMutations()
  const [dueOn, setDueOn] = useState(() => (schedule.due_on < todayInClinic() ? todayInClinic() : schedule.due_on))
  const [reason, setReason] = useState('')
  const moved = dueOn !== schedule.due_on

  return (
    <FormShell
      title={`Fecha del refuerzo · ${schedule.product_name}`}
      submitLabel="Confirmar fecha"
      busy={confirm.isPending}
      disabled={dueOn === '' || (moved && reason.trim() === '')}
      error={confirm.isError ? preventiveMessage(confirm.error) : null}
      onCancel={onDone}
      onSubmit={() => confirm.mutate({ id: schedule.id, due_on: dueOn, reason: reason || null }, { onSuccess: onDone })}
    >
      <FormField label="Fecha acordada">{(props) => <Input {...props} type="date" min={todayInClinic()} value={dueOn} onChange={(event) => setDueOn(event.target.value)} />}</FormField>
      {moved && <FormField label="Por qué se cambia">{(props) => <Input {...props} value={reason} onChange={(event) => setReason(event.target.value)} />}</FormField>}
    </FormShell>
  )
}

export function ReasonForm({ title, submitLabel, busy, error, onCancel, onSubmit }: { title: string; submitLabel: string; busy: boolean; error: unknown; onCancel: () => void; onSubmit: (reason: string) => void }) {
  const [reason, setReason] = useState('')

  return (
    <FormShell title={title} submitLabel={submitLabel} busy={busy} disabled={reason.trim().length < 5} error={error ? preventiveMessage(error) : null} onCancel={onCancel} onSubmit={() => onSubmit(reason)}>
      <FormField label="Motivo">{(props) => <Input {...props} value={reason} onChange={(event) => setReason(event.target.value)} />}</FormField>
    </FormShell>
  )
}
