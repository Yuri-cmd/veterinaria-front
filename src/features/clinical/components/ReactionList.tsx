import { useState, type FormEvent } from 'react'
import { formMessage } from '../../../shared/api'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, FormField, Input, Modal } from '../../../shared/ui'
import { useReactionMutations, type AdverseReaction } from '../reactionsApi'

const day = (value: string) => value.split('-').reverse().join('/')

function VoidReaction({ reaction, onClose }: { reaction: AdverseReaction; onClose: () => void }) {
  const { void: voidReaction } = useReactionMutations()
  const [reason, setReason] = useState('')
  const message = formMessage(voidReaction.error)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (reason.trim().length >= 5 && !voidReaction.isPending) voidReaction.mutate({ id: reaction.id, reason: reason.trim() }, { onSuccess: onClose })
  }

  return (
    <form aria-label="Anular reacción" onSubmit={submit} className="flex w-[min(94vw,30rem)] flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">Anular reacción</h2>
      <p className="font-body text-body-md text-on-surface-variant">Úsalo solo si se anotó por error. Si además se registró como alergia, corrígela en los antecedentes del paciente.</p>
      {message && <Alert tone="error">{message}</Alert>}
      <FormField label="Motivo">{(controlProps) => <Input {...controlProps} maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} />}</FormField>
      <div className="flex justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={reason.trim().length < 5 || voidReaction.isPending}>
          Anular
        </Button>
      </div>
    </form>
  )
}

/** Reacciones adversas del paciente; las anuladas siguen a la vista. No ocupa sitio si no hay ninguna. */
export function ReactionList({ reactions }: { reactions: AdverseReaction[] }) {
  const canVoid = usePermissions().can('clinical.medication.administer')
  const [voiding, setVoiding] = useState<AdverseReaction | null>(null)
  if (reactions.length === 0) return null

  return (
    <section aria-labelledby="history-reactions" className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 id="history-reactions" className="font-title text-title-md text-on-surface">
        Reacciones adversas
      </h2>
      <ul className="flex flex-col divide-y divide-outline-variant">
        {reactions.map((reaction) => (
          <li key={reaction.id} className="flex flex-wrap items-start justify-between gap-gutter-sm py-gutter-sm font-body text-body-md text-on-surface">
            <div className="flex flex-col gap-gutter-xs">
              <span className="flex flex-wrap items-center gap-gutter-xs">
                <strong>{reaction.medication ?? 'Medicamento'}</strong>
                <Badge tone={reaction.voided_at ? 'neutral' : 'danger'}>{reaction.voided_at ? 'Anulada' : reaction.severity_label}</Badge>
              </span>
              <span>{reaction.description}</span>
              <span className="text-on-surface-variant">
                {day(reaction.occurred_on)}
                {reaction.recorded_by ? ` · registró ${reaction.recorded_by}` : ''}
                {reaction.void_reason ? ` · anulada: ${reaction.void_reason}` : ''}
              </span>
            </div>
            {canVoid && !reaction.voided_at && (
              <Button variant="danger-ghost" size="sm" aria-label={`Anular reacción a ${reaction.medication}`} onClick={() => setVoiding(reaction)}>
                Anular
              </Button>
            )}
          </li>
        ))}
      </ul>
      {voiding && (
        <Modal label="Anular reacción" onClose={() => setVoiding(null)}>
          <VoidReaction reaction={voiding} onClose={() => setVoiding(null)} />
        </Modal>
      )}
    </section>
  )
}
