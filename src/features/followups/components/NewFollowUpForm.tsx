import { useState } from 'react'
import { useCatalog } from '../../../shared/catalogs'
import { Alert, Button, FormField, Input, Select } from '../../../shared/ui'
import { followUpMessage, useFollowUpMutations } from '../api'
import { todayInClinic } from '../dates'

const PRIORITIES = [
  { value: 'normal', label: 'Prioridad normal' },
  { value: 'high', label: 'Prioridad alta' },
  { value: 'urgent', label: 'Urgente' },
]
const ASSIGNEES = [
  { value: 'me', label: 'Yo' },
  { value: 'receptionist', label: 'Recepción' },
  { value: 'veterinarian', label: 'Veterinarios' },
]

export function NewFollowUpForm({ patientId, source, onDone }: { patientId: string; source: { type: string; id: string } | null; onDone: () => void }) {
  const types = useCatalog('follow_up_type').data ?? []
  const { create } = useFollowUpMutations()
  const [type, setType] = useState('')
  const [reason, setReason] = useState('')
  const [dueOn, setDueOn] = useState('')
  const [priority, setPriority] = useState('normal')
  const [assignee, setAssignee] = useState('me')

  return (
    <form
      className="flex w-full max-w-2xl flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg"
      onSubmit={(event) => {
        event.preventDefault()
        create.mutate({ patient_id: patientId, type, reason, priority, due_on: dueOn, assignee, source_type: source?.type ?? null, source_id: source?.id ?? null }, { onSuccess: onDone })
      }}
    >
      <h2 className="font-title text-title-lg text-on-surface">Nuevo seguimiento</h2>
      <Select aria-label="Tipo de seguimiento" options={[{ value: '', label: 'Elige el tipo' }, ...types.map((item) => ({ value: item.code, label: item.name }))]} value={type} onChange={setType} />
      <FormField label="Qué hay que controlar">{(props) => <Input {...props} value={reason} onChange={(event) => setReason(event.target.value)} />}</FormField>
      <FormField label="Para cuándo">{(props) => <Input {...props} type="date" min={todayInClinic()} value={dueOn} onChange={(event) => setDueOn(event.target.value)} />}</FormField>
      <Select aria-label="Responsable" options={ASSIGNEES} value={assignee} onChange={setAssignee} />
      <Select aria-label="Prioridad" options={PRIORITIES} value={priority} onChange={setPriority} />
      {create.isError && <Alert tone="error">{followUpMessage(create.error)}</Alert>}
      <div className="flex justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={create.isPending || type === '' || reason.trim().length < 5 || dueOn === ''}>
          Programar seguimiento
        </Button>
      </div>
    </form>
  )
}
