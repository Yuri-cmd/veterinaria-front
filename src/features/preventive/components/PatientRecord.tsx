import { useNavigate } from 'react-router'
import { useState } from 'react'
import { PatientAlertList, usePatientAlerts } from '../../../shared/patients'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, Modal, Spinner } from '../../../shared/ui'
import { cardUrl, usePreventiveMutations, usePreventiveRecord, type Application, type Schedule } from '../api'
import { showDate, todayInClinic } from '../dates'
import { ApplicationForm } from './ApplicationForm'
import { ConfirmForm, ReactionForm, ReasonForm } from './RecordDialogs'

type Dialog = { kind: 'apply' } | { kind: 'confirm' | 'cancel'; schedule: Schedule } | { kind: 'react' | 'void'; application: Application }

const CARD = 'flex flex-wrap items-center justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md'

/** Vacunas y desparasitaciones de un paciente, con sus refuerzos pendientes. */
export function PatientRecord({ patientId }: { patientId: string }) {
  const { can } = usePermissions()
  const navigate = useNavigate()
  const record = usePreventiveRecord(patientId)
  const alerts = usePatientAlerts(patientId)
  const { cancel, voidApplication } = usePreventiveMutations()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const close = () => setDialog(null)
  const data = record.data

  if (record.isLoading) return <Spinner />
  if (!data) return <Alert tone="error">No se pudo cargar el carné.</Alert>

  return (
    <section aria-labelledby="preventive-title" className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 id="preventive-title" className="font-headline text-headline-lg text-on-surface">
            Vacunas de {data.patient.name}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">{data.patient.code}</p>
        </div>
        <div className="flex gap-gutter-sm">
          <a className="inline-flex min-h-[44px] items-center rounded-base border border-outline-variant bg-surface-container-lowest px-gutter-lg font-label text-label-lg text-primary hover:bg-surface-container-low" href={cardUrl(patientId)} target="_blank" rel="noopener">
            Carné PDF
          </a>
          {can('documents.document.create') && (
            <Button variant="secondary" onClick={() => void navigate(`/documentos?paciente=${patientId}&certificado=vacunacion`)}>
              Certificado
            </Button>
          )}
          {can('preventive.record.apply') && !data.patient.deceased && <Button onClick={() => setDialog({ kind: 'apply' })}>+ Registrar aplicación</Button>}
        </div>
      </header>

      <PatientAlertList alerts={alerts.data ?? []} />

      {data.patient.deceased && <Alert tone="info">El paciente figura como fallecido: no se programan refuerzos.</Alert>}

      {!data.patient.deceased && data.schedules.length > 0 && (
        <section aria-labelledby="next-title" className="flex flex-col gap-gutter-sm">
          <h2 id="next-title" className="font-title text-title-lg text-on-surface">Próximos refuerzos</h2>
          <ul aria-label="Próximos refuerzos" className="flex flex-col gap-gutter-sm">
            {data.schedules.map((schedule) => (
              <li key={schedule.id} className={CARD}>
                <span className="font-body text-body-md text-on-surface">
                  <strong>{schedule.product_name}</strong> · {showDate(schedule.due_on)}
                </span>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  {schedule.due_on < todayInClinic() ? <Badge tone="danger">Vencido</Badge> : <Badge tone={schedule.confirmed ? 'success' : 'neutral'}>{schedule.confirmed ? 'Confirmado' : 'Sugerido'}</Badge>}
                  {can('preventive.schedule.manage') && (
                    <>
                      <Button variant="secondary" size="sm" onClick={() => setDialog({ kind: 'confirm', schedule })}>Confirmar fecha</Button>
                      <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: 'cancel', schedule })}>Quitar</Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="history-title" className="flex flex-col gap-gutter-sm">
        <h2 id="history-title" className="font-title text-title-lg text-on-surface">Aplicaciones</h2>
        {data.applications.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">Todavía no hay aplicaciones registradas.</p>
        ) : (
          <ul aria-label="Aplicaciones" className="flex flex-col gap-gutter-sm">
            {data.applications.map((application) => (
              <li key={application.id} className={CARD}>
                <div className="flex flex-col gap-gutter-xs">
                  <span className={application.voided ? 'font-title text-title-md text-on-surface-variant line-through' : 'font-title text-title-md text-on-surface'}>
                    {application.product_name} · dosis {application.dose_number}
                  </span>
                  <span className="font-body text-body-md text-on-surface-variant">
                    {[showDate(application.applied_on), application.kind_label, application.dose, application.route && `vía ${application.route}`, application.site, application.lot && `lote ${application.lot}`, application.is_external ? 'declarada por el tutor' : application.professional].filter(Boolean).join(' · ')}
                  </span>
                  {application.void_reason && <span className="font-body text-body-md text-error">Anulada: {application.void_reason}</span>}
                  {application.reactions.map((reaction) => (
                    <span key={reaction.id} className="font-body text-body-md text-error">
                      Reacción del {showDate(reaction.occurred_on)}: {reaction.description}
                    </span>
                  ))}
                </div>
                {!application.voided && can('preventive.record.apply') && (
                  <div className="flex gap-gutter-sm">
                    <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: 'react', application })}>Reacción</Button>
                    <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: 'void', application })}>Anular</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {dialog && (
        <Modal label="Vacunas" onClose={close}>
          {dialog.kind === 'apply' && <ApplicationForm record={data} onDone={close} />}
          {dialog.kind === 'confirm' && <ConfirmForm schedule={dialog.schedule} onDone={close} />}
          {dialog.kind === 'react' && <ReactionForm application={dialog.application} onDone={close} />}
          {dialog.kind === 'cancel' && (
            <ReasonForm title={`Quitar el refuerzo de ${dialog.schedule.product_name}`} submitLabel="Quitar refuerzo" busy={cancel.isPending} error={cancel.error} onCancel={close} onSubmit={(reason) => cancel.mutate({ id: dialog.schedule.id, reason }, { onSuccess: close })} />
          )}
          {dialog.kind === 'void' && (
            <ReasonForm title={`Anular ${dialog.application.product_name}`} submitLabel="Anular aplicación" busy={voidApplication.isPending} error={voidApplication.error} onCancel={close} onSubmit={(reason) => voidApplication.mutate({ id: dialog.application.id, reason }, { onSuccess: close })} />
          )}
        </Modal>
      )}
    </section>
  )
}
