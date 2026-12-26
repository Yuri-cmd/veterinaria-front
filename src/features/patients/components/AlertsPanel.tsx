import { useState, type FormEvent } from 'react'
import { usePermissions } from '../../../shared/auth'
import { PatientAlertList, SEVERITY_ALERT_LABEL, usePatientAlerts, type AlertSeverity } from '../../../shared/patients'
import { Alert, Badge, Button, FormField, Input, SegmentedControl, Spinner, Textarea } from '../../../shared/ui'
import type { BadgeTone } from '../../../shared/ui'
import { backgroundMessage, patientFieldErrors, useAlertMutations, useManualAlerts, type AlertInput, type AlertKind, type ManualAlert, type Patient, type StatusChange } from '../api'
import { ALERT_KIND_LABEL } from '../labels'

const TONE: Record<AlertSeverity, BadgeTone> = { info: 'neutral', warning: 'warning', critical: 'danger' }
const kindOptions = (Object.keys(ALERT_KIND_LABEL) as AlertKind[]).map((value) => ({ value, label: ALERT_KIND_LABEL[value] }))
const severityOptions = (Object.keys(SEVERITY_ALERT_LABEL) as AlertSeverity[]).map((value) => ({ value, label: SEVERITY_ALERT_LABEL[value] }))

interface AlertFormProps {
  item?: ManualAlert
  saving: boolean
  error: unknown
  onSave: (input: AlertInput) => void
  onCancel: () => void
}

function AlertForm({ item, saving, error, onSave, onCancel }: AlertFormProps) {
  const [kind, setKind] = useState<AlertKind>(item?.kind ?? 'handling_risk')
  const [severity, setSeverity] = useState<AlertSeverity>(item?.severity ?? 'warning')
  const [title, setTitle] = useState(item?.title ?? '')
  const [detail, setDetail] = useState(item?.detail ?? '')
  const errors = patientFieldErrors(error)
  const message = backgroundMessage(error)
  const valid = title.trim().length >= 3
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (valid && !saving) onSave({ kind, severity, title: title.trim(), detail: detail.trim() === '' ? null : detail.trim() })
  }

  return (
    <form onSubmit={submit} aria-label={item ? 'Editar alerta' : 'Nueva alerta'} className="flex flex-col gap-gutter-md rounded border border-primary bg-surface-container-low p-gutter-md">
      {message && <Alert tone="error">{message}</Alert>}
      <div className="flex flex-col gap-gutter-xs">
        <span aria-hidden="true" className="font-label text-label-lg text-on-surface">Tipo de alerta</span>
        <SegmentedControl label="Tipo de alerta" value={kind} onChange={(value) => setKind(value as AlertKind)} options={kindOptions} />
      </div>
      <div className="flex flex-col gap-gutter-xs">
        <span aria-hidden="true" className="font-label text-label-lg text-on-surface">¿Qué tan importante es?</span>
        <SegmentedControl label="Importancia" value={severity} onChange={(value) => setSeverity(value as AlertSeverity)} options={severityOptions} />
      </div>
      <FormField label="¿Qué hay que tener en cuenta?" error={errors.title} hint="En pocas palabras. Ej.: muerde al manipular, no entregar sin autorización.">
        {(controlProps) => <Input {...controlProps} value={title} onChange={(event) => setTitle(event.target.value)} />}
      </FormField>
      <FormField label="Más detalle (opcional)" error={errors.detail}>
        {(controlProps) => <Textarea {...controlProps} rows={2} value={detail} onChange={(event) => setDetail(event.target.value)} />}
      </FormField>
      <div className="flex flex-wrap justify-between gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={!valid || saving}>{item ? 'Guardar cambios' : 'Guardar alerta'}</Button>
      </div>
    </form>
  )
}

function AlertCard({ alert, busy, onEdit, onChangeStatus }: { alert: ManualAlert; busy: boolean; onEdit: () => void; onChangeStatus: (change: StatusChange) => void }) {
  const [askingError, setAskingError] = useState(false)
  const [reason, setReason] = useState('')
  const closed = alert.status !== 'active'

  return (
    <li className={closed ? 'flex flex-col gap-gutter-xs rounded border border-outline-variant p-gutter-md opacity-80' : 'flex flex-col gap-gutter-xs rounded border border-outline-variant p-gutter-md'}>
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <span className={alert.status === 'entered_in_error' ? 'font-title text-title-md text-on-surface-variant line-through' : 'font-title text-title-md text-on-surface'}>{alert.title}</span>
        <Badge tone={TONE[alert.severity]}>{SEVERITY_ALERT_LABEL[alert.severity]}</Badge>
        <Badge>{ALERT_KIND_LABEL[alert.kind]}</Badge>
        {alert.status === 'resolved' && <Badge>Resuelta</Badge>}
        {alert.status === 'entered_in_error' && <Badge tone="danger">Registrada por error</Badge>}
      </div>
      {alert.detail && <p className="font-body text-body-md text-on-surface-variant">{alert.detail}</p>}
      {alert.status === 'entered_in_error' && alert.status_reason && <p className="font-body text-body-md text-on-surface-variant">Motivo: {alert.status_reason}</p>}
      {askingError ? (
        <form
          aria-label="Marcar alerta como error"
          className="flex flex-wrap items-center gap-gutter-sm"
          onSubmit={(event) => {
            event.preventDefault()
            if (reason.trim().length >= 5) onChangeStatus({ status: 'entered_in_error', status_reason: reason.trim() })
          }}
        >
          <div className="min-w-[14rem] flex-1">
            <Input aria-label="¿Por qué se marca como error?" placeholder="¿Por qué se marca como error?" value={reason} onChange={(event) => setReason(event.target.value)} />
          </div>
          <Button variant="secondary" size="sm" onClick={() => setAskingError(false)}>Cancelar</Button>
          <Button type="submit" variant="danger" size="sm" disabled={reason.trim().length < 5 || busy}>Marcar como error</Button>
        </form>
      ) : (
        alert.status !== 'entered_in_error' && (
          <div className="flex flex-wrap justify-end gap-gutter-xs">
            <Button variant="ghost" size="sm" onClick={onEdit}>Editar</Button>
            {alert.status === 'active' ? (
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => onChangeStatus({ status: 'resolved' })}>Marcar resuelta</Button>
            ) : (
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => onChangeStatus({ status: 'active' })}>Reactivar</Button>
            )}
            <Button variant="danger-ghost" size="sm" onClick={() => setAskingError(true)}>Fue un error</Button>
          </div>
        )
      )}
    </li>
  )
}

type FormState = { item?: ManualAlert } | null

/**
 * Alertas del paciente: las manuales (riesgo de manejo y restricción) se administran aquí; las de alergia y condición
 * crónica salen solas de Antecedentes y alergias y solo se muestran, para que no puedan quedar desactualizadas.
 */
export function AlertsPanel({ patient }: { patient: Patient }) {
  const { can } = usePermissions()
  const canManage = can('patients.alert.manage') && patient.status !== 'deceased'
  const current = usePatientAlerts(patient.id)
  const manual = useManualAlerts(patient.id, can('patients.alert.manage'))
  const { saveAlert } = useAlertMutations(patient.id)
  const [form, setForm] = useState<FormState>(null)
  const [showClosed, setShowClosed] = useState(false)
  const close = () => {
    saveAlert.reset()
    setForm(null)
  }

  if (current.isPending) return <Spinner label="Cargando alertas…" />
  if (current.isError) return <Alert tone="error">No pudimos cargar las alertas.</Alert>

  const automatic = current.data.filter((alert) => alert.origin !== 'manual')
  const manualItems = canManage || can('patients.alert.manage') ? (manual.data ?? []) : []
  const visibleManual = manualItems.filter((alert) => showClosed || alert.status === 'active')
  const closedCount = manualItems.filter((alert) => alert.status !== 'active').length
  const readOnlyManual = current.data.filter((alert) => alert.origin === 'manual')

  return (
    <div className="flex flex-col gap-gutter-lg">
      {form === null && saveAlert.error ? <Alert tone="error">{backgroundMessage(saveAlert.error)}</Alert> : null}

      <section aria-labelledby="patient-manual-alerts" className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h4 id="patient-manual-alerts" className="font-title text-title-md text-on-surface">Avisos del equipo</h4>
          {canManage && form === null && <Button variant="secondary" size="sm" onClick={() => setForm({})}>Agregar alerta</Button>}
        </div>
        <p className="font-label text-label-md text-on-surface-variant">Riesgos al manejar al animal o restricciones. Los ve todo el personal que atiende al paciente.</p>
        {form !== null && (
          <AlertForm
            key={form.item?.id ?? 'nueva'}
            item={form.item}
            saving={saveAlert.isPending}
            error={saveAlert.error}
            onCancel={close}
            onSave={(input) => saveAlert.mutate({ item: form.item, input }, { onSuccess: close })}
          />
        )}
        {can('patients.alert.manage') ? (
          visibleManual.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">{manualItems.length === 0 ? 'Sin avisos del equipo.' : 'No hay avisos vigentes.'}</p>
          ) : (
            <ul className="flex flex-col gap-gutter-sm">
              {visibleManual.map((alert) => (
                <AlertCard
                  key={alert.id}
                  alert={alert}
                  busy={saveAlert.isPending}
                  onEdit={() => setForm({ item: alert })}
                  onChangeStatus={(change) => saveAlert.mutate({ item: alert, input: { kind: alert.kind, severity: alert.severity, title: alert.title, detail: alert.detail }, change })}
                />
              ))}
            </ul>
          )
        ) : readOnlyManual.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">Sin avisos del equipo.</p>
        ) : (
          <PatientAlertList alerts={readOnlyManual} />
        )}
        {closedCount > 0 && (
          <div>
            <Button variant="ghost" size="sm" onClick={() => setShowClosed((value) => !value)}>
              {showClosed ? 'Ocultar resueltas y corregidas' : `Ver resueltas y corregidas (${closedCount})`}
            </Button>
          </div>
        )}
      </section>

      {automatic.length > 0 && (
        <section aria-labelledby="patient-auto-alerts" className="flex flex-col gap-gutter-sm">
          <h4 id="patient-auto-alerts" className="font-title text-title-md text-on-surface">Alertas automáticas</h4>
          <p className="font-label text-label-md text-on-surface-variant">Salen solas de las alergias y condiciones crónicas vigentes. Para cambiarlas, ve a «Antecedentes y alergias».</p>
          <PatientAlertList alerts={automatic} />
        </section>
      )}
    </div>
  )
}
