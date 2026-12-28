import { useState, type FormEvent } from 'react'
import { fieldErrors, formMessage } from '../../../shared/api'
import { Alert, Button, FormField, Input, Textarea } from '../../../shared/ui'
import { useEncounterMutations } from '../api'

/** Corrige o amplía una consulta cerrada. La adenda queda a la vista con su autor y su motivo; nada se edita ni se borra. */
export function AddendumForm({ encounterId, onDone, onCancel }: { encounterId: string; onDone: () => void; onCancel: () => void }) {
  const { addendum } = useEncounterMutations(encounterId)
  const [reason, setReason] = useState('')
  const [body, setBody] = useState('')
  const errors = fieldErrors(addendum.error)
  const message = formMessage(addendum.error)
  const valid = reason.trim().length >= 5 && body.trim().length >= 10

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || addendum.isPending) return
    addendum.mutate({ reason: reason.trim(), body: body.trim() }, { onSuccess: onDone })
  }

  return (
    <form
      aria-label="Nueva adenda"
      onSubmit={submit}
      className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg"
    >
      <h2 className="font-title text-title-lg text-on-surface">Agregar una adenda</h2>
      <p className="font-body text-body-md text-on-surface-variant">
        La consulta cerrada no se modifica. Lo que escribas aquí se suma a ella, con tu nombre y la fecha.
      </p>
      {message && <Alert tone="error">{message}</Alert>}
      <FormField label="Motivo de la adenda" error={errors.reason} hint="Por ejemplo: error en la dosis anotada.">
        {(controlProps) => <Input {...controlProps} value={reason} onChange={(event) => setReason(event.target.value)} />}
      </FormField>
      <FormField label="Qué se corrige o se agrega" error={errors.body}>
        {(controlProps) => <Textarea {...controlProps} rows={5} value={body} onChange={(event) => setBody(event.target.value)} />}
      </FormField>
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || addendum.isPending}>
          Guardar adenda
        </Button>
      </div>
    </form>
  )
}
