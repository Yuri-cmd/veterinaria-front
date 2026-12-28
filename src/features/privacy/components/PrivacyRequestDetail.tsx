import { useState } from 'react'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, FormField, Textarea } from '../../../shared/ui'
import { privacyFieldErrors, privacyMessage, usePrivacyMutations, type PrivacyRequest, type PrivacyStatus } from '../api'
import { CHANNEL_LABEL, IDENTITY_CHECK_LABEL, STATUS_TONE, deadline } from '../labels'

const day = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long' })
const stamp = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' })
const dayOf = (iso: string) => day.format(new Date(`${iso}T12:00:00`))

type Closing = Extract<PrivacyStatus, 'fulfilled' | 'rejected'>

const CLOSING: Record<Closing, { title: string; hint: string; confirm: string }> = {
  fulfilled: { title: 'Marcar como atendida', hint: 'Cuenta qué se hizo: qué se le entregó, corrigió o eliminó.', confirm: 'Marcar como atendida' },
  rejected: { title: 'Rechazar la solicitud', hint: 'Explica por qué no procede. Queda por escrito.', confirm: 'Rechazar' },
}

/** Una solicitud de datos personales: lo que pidió, el plazo y cómo se resolvió. Quien administra privacidad la avanza. */
export function PrivacyRequestDetail({ request, onClose }: { request: PrivacyRequest; onClose: () => void }) {
  const canManage = usePermissions().can('privacy.request.manage')
  const { transition } = usePrivacyMutations()
  const [closing, setClosing] = useState<Closing | null>(null)
  const [resolution, setResolution] = useState('')
  const open = request.status === 'received' || request.status === 'in_review'
  const due = deadline(request)
  const message = privacyMessage(transition.error)
  const errors = privacyFieldErrors(transition.error)

  const move = (to: PrivacyStatus, text?: string) => transition.mutate({ request, to, resolution: text }, { onSuccess: () => setClosing(null) })

  return (
    <section aria-label={`Solicitud ${request.code}`} className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-title text-title-lg text-on-surface">{request.code}</h3>
          <p className="font-body text-body-md text-on-surface-variant">{request.type_label}</p>
          <span className="flex flex-wrap items-center gap-gutter-sm">
            <Badge tone={STATUS_TONE[request.status]}>{request.status_label}</Badge>
            {due && <Badge tone={due.tone}>{due.text}</Badge>}
          </span>
        </div>
        <Button variant="secondary" onClick={onClose}>
          Cerrar
        </Button>
      </header>

      {message && <Alert tone="error">{message}</Alert>}

      <dl className="grid gap-gutter-md sm:grid-cols-2 font-body text-body-md">
        <div>
          <dt className="font-label text-label-md text-on-surface-variant">Cliente</dt>
          <dd className="text-on-surface">{request.client?.name ?? '—'}</dd>
        </div>
        <div>
          <dt className="font-label text-label-md text-on-surface-variant">Recibida</dt>
          <dd className="text-on-surface">{dayOf(request.received_on)} · {CHANNEL_LABEL[request.channel]}</dd>
        </div>
        <div>
          <dt className="font-label text-label-md text-on-surface-variant">Plazo para responder</dt>
          <dd className="text-on-surface">{dayOf(request.due_on)}</dd>
        </div>
        <div>
          <dt className="font-label text-label-md text-on-surface-variant">Identidad</dt>
          <dd className="text-on-surface">{IDENTITY_CHECK_LABEL[request.identity_check]}</dd>
        </div>
        {request.requester_name && (
          <div>
            <dt className="font-label text-label-md text-on-surface-variant">La presentó</dt>
            <dd className="text-on-surface">{request.requester_name} (representante)</dd>
          </div>
        )}
      </dl>

      <section aria-label="Lo que pide" className="flex flex-col gap-gutter-xs">
        <h4 className="font-title text-title-md text-on-surface">Lo que pide</h4>
        <p className="whitespace-pre-wrap font-body text-body-md text-on-surface">{request.detail}</p>
      </section>

      {!open && (
        <section aria-label="Cómo se resolvió" className="flex flex-col gap-gutter-xs">
          <h4 className="font-title text-title-md text-on-surface">Cómo se resolvió</h4>
          {request.resolution ? <p className="whitespace-pre-wrap font-body text-body-md text-on-surface">{request.resolution}</p> : <p className="font-body text-body-md text-on-surface-variant">Se dio por retirada.</p>}
          <p className="font-label text-label-md text-on-surface-variant">
            {request.resolved_at ? stamp.format(new Date(request.resolved_at)) : ''}
            {request.resolved_by ? ` · ${request.resolved_by}` : ''}
          </p>
        </section>
      )}

      {open && canManage && closing === null && (
        <div className="flex flex-wrap gap-gutter-sm">
          {request.status === 'received' && (
            <Button variant="secondary" disabled={transition.isPending} onClick={() => move('in_review')}>
              Pasar a en revisión
            </Button>
          )}
          <Button onClick={() => setClosing('fulfilled')}>Marcar como atendida</Button>
          <Button variant="secondary" onClick={() => setClosing('rejected')}>
            Rechazar
          </Button>
          <Button variant="danger-ghost" disabled={transition.isPending} onClick={() => move('withdrawn')}>
            El cliente la retiró
          </Button>
        </div>
      )}

      {closing !== null && (
        <form
          aria-label={CLOSING[closing].title}
          noValidate
          className="flex flex-col gap-gutter-md rounded border border-primary bg-surface-container-low p-gutter-md"
          onSubmit={(event) => {
            event.preventDefault()
            move(closing, resolution.trim())
          }}
        >
          <FormField label={CLOSING[closing].title} hint={CLOSING[closing].hint} error={errors.resolution}>
            {(control) => <Textarea {...control} rows={3} maxLength={2000} value={resolution} onChange={(event) => setResolution(event.target.value)} />}
          </FormField>
          <div className="flex flex-wrap justify-between gap-gutter-sm">
            <Button
              variant="secondary"
              onClick={() => {
                setClosing(null)
                transition.reset()
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={transition.isPending}>
              {CLOSING[closing].confirm}
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
