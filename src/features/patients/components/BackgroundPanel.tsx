import { useState, type ReactNode } from 'react'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, Input, Spinner } from '../../../shared/ui'
import type { BadgeTone } from '../../../shared/ui'
import {
  backgroundMessage,
  useBackgroundMutations,
  usePatientBackground,
  type Allergy,
  type AllergySeverity,
  type HistoryItem,
  type Patient,
  type StatusChange,
} from '../api'
import { ALLERGY_CATEGORY_LABEL, HISTORY_KIND_LABEL, SEVERITY_LABEL, SOURCE_LABEL } from '../labels'
import { AllergyForm, HistoryForm } from './BackgroundForms'

const day = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'America/Lima' })
const SEVERITY_TONE: Record<AllergySeverity, BadgeTone> = { mild: 'neutral', moderate: 'warning', severe: 'danger', life_threatening: 'danger' }

type Record_ = Allergy | HistoryItem

interface CardProps {
  title: string
  badges: ReactNode
  lines: string[]
  record: Record_
  canManage: boolean
  canConfirm: boolean
  busy: boolean
  onEdit: () => void
  onConfirm: () => void
  onChangeStatus: (change: StatusChange) => void
}

/** Una alergia o un antecedente: qué es, de dónde viene, si alguien lo confirmó y las acciones discretas de la fila. */
function RecordCard({ title, badges, lines, record, canManage, canConfirm, busy, onEdit, onConfirm, onChangeStatus }: CardProps) {
  const [askingError, setAskingError] = useState(false)
  const [reason, setReason] = useState('')
  const closed = record.status !== 'active'

  return (
    <li className={closed ? 'flex flex-col gap-gutter-xs rounded border border-outline-variant p-gutter-md opacity-80' : 'flex flex-col gap-gutter-xs rounded border border-outline-variant p-gutter-md'}>
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <span className={record.status === 'entered_in_error' ? 'font-title text-title-md text-on-surface-variant line-through' : 'font-title text-title-md text-on-surface'}>{title}</span>
        {badges}
        {record.status === 'resolved' && <Badge>Resuelto</Badge>}
        {record.status === 'entered_in_error' && <Badge tone="danger">Registrado por error</Badge>}
      </div>
      {lines.map((line) => (
        <p key={line} className="font-body text-body-md text-on-surface-variant">{line}</p>
      ))}
      {record.status === 'entered_in_error' && record.status_reason && <p className="font-body text-body-md text-on-surface-variant">Motivo: {record.status_reason}</p>}
      <p className="font-label text-label-md text-on-surface-variant">
        {SOURCE_LABEL[record.source]} ·{' '}
        {record.confirmed_at ? `Confirmado por ${record.confirmed_by?.name ?? 'un profesional'} el ${day.format(new Date(record.confirmed_at))}` : 'Sin confirmar'}
      </p>
      {canManage && askingError ? (
        <form
          aria-label="Marcar como error"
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
        canManage &&
        record.status !== 'entered_in_error' && (
          <div className="flex flex-wrap justify-end gap-gutter-xs">
            {canConfirm && !record.confirmed_at && record.status === 'active' && (
              <Button variant="ghost" size="sm" disabled={busy} onClick={onConfirm}>Confirmar</Button>
            )}
            <Button variant="ghost" size="sm" onClick={onEdit}>Editar</Button>
            {record.status === 'active' ? (
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => onChangeStatus({ status: 'resolved' })}>Marcar resuelto</Button>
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

type FormState = { kind: 'allergy'; item?: Allergy } | { kind: 'history'; item?: HistoryItem } | null

/** Antecedentes y alergias del paciente. Las alergias van primero porque son las que pueden cambiar una decisión. */
export function BackgroundPanel({ patient }: { patient: Patient }) {
  const { can } = usePermissions()
  const canManage = can('patients.background.manage') && patient.status !== 'deceased'
  const canConfirm = can('patients.background.confirm')
  const query = usePatientBackground(patient.id, true)
  const mutations = useBackgroundMutations(patient.id)
  const [form, setForm] = useState<FormState>(null)
  const [showClosed, setShowClosed] = useState(false)
  const busy = Object.values(mutations).some((mutation) => mutation.isPending)
  const message =
    backgroundMessage(mutations.confirmAllergy.error) ?? backgroundMessage(mutations.confirmHistory.error) ?? (form === null ? backgroundMessage(mutations.saveAllergy.error) ?? backgroundMessage(mutations.saveHistory.error) : null)
  const close = () => {
    mutations.saveAllergy.reset()
    mutations.saveHistory.reset()
    setForm(null)
  }
  /** Al terminar de guardar solo se cierra el formulario que se guardó: la recarga de datos puede tardar y quien ya abrió otro no debe perderlo. */
  const closeSaved = (saved: NonNullable<FormState>) => () => setForm((current) => (current === saved ? null : current))

  if (query.isPending) return <Spinner label="Cargando antecedentes y alergias…" />
  if (query.isError) return <Alert tone="error">No pudimos cargar los antecedentes y alergias.</Alert>

  const allergies = query.data.allergies
  const history = query.data.history
  const closedCount = [...allergies, ...history].filter((record) => record.status !== 'active').length
  const visible = <T extends Record_>(records: T[]) => records.filter((record) => showClosed || record.status === 'active')

  const allergyInput = (item: Allergy) => ({ category: item.category, substance: item.substance, severity: item.severity, reaction: item.reaction, source: item.source })
  const historyInput = (item: HistoryItem) => ({ kind: item.kind, title: item.title, detail: item.detail, occurred_on: item.occurred_on, source: item.source })

  return (
    <div className="flex flex-col gap-gutter-lg">
      {message && <Alert tone="error">{message}</Alert>}

      <section aria-labelledby="patient-allergies" className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h4 id="patient-allergies" className="font-title text-title-md text-on-surface">Alergias</h4>
          {canManage && form?.kind !== 'allergy' && <Button variant="secondary" size="sm" onClick={() => setForm({ kind: 'allergy' })}>Agregar alergia</Button>}
        </div>
        {form?.kind === 'allergy' && (
          <AllergyForm
            key={form.item?.id ?? 'nueva'}
            item={form.item}
            canConfirm={canConfirm}
            saving={mutations.saveAllergy.isPending}
            error={mutations.saveAllergy.error}
            message={backgroundMessage(mutations.saveAllergy.error)}
            onCancel={close}
            onSave={(input, confirm) => mutations.saveAllergy.mutate({ item: form.item, input, confirm }, { onSuccess: closeSaved(form) })}
          />
        )}
        {visible(allergies).length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">{allergies.length === 0 ? 'Sin alergias registradas. Si no se preguntó, no significa que no tenga.' : 'No hay alergias vigentes.'}</p>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {visible(allergies).map((allergy) => (
              <RecordCard
                key={allergy.id}
                title={allergy.substance}
                badges={
                  <>
                    <Badge tone={SEVERITY_TONE[allergy.severity]}>{SEVERITY_LABEL[allergy.severity]}</Badge>
                    <Badge>{ALLERGY_CATEGORY_LABEL[allergy.category]}</Badge>
                  </>
                }
                lines={allergy.reaction ? [allergy.reaction] : []}
                record={allergy}
                canManage={canManage}
                canConfirm={canConfirm}
                busy={busy}
                onEdit={() => setForm({ kind: 'allergy', item: allergy })}
                onConfirm={() => mutations.confirmAllergy.mutate(allergy)}
                onChangeStatus={(change) => mutations.saveAllergy.mutate({ item: allergy, input: allergyInput(allergy), change })}
              />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="patient-history" className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h4 id="patient-history" className="font-title text-title-md text-on-surface">Antecedentes</h4>
          {canManage && form?.kind !== 'history' && <Button variant="secondary" size="sm" onClick={() => setForm({ kind: 'history' })}>Agregar antecedente</Button>}
        </div>
        {form?.kind === 'history' && (
          <HistoryForm
            key={form.item?.id ?? 'nuevo'}
            item={form.item}
            canConfirm={canConfirm}
            saving={mutations.saveHistory.isPending}
            error={mutations.saveHistory.error}
            message={backgroundMessage(mutations.saveHistory.error)}
            onCancel={close}
            onSave={(input, confirm) => mutations.saveHistory.mutate({ item: form.item, input, confirm }, { onSuccess: closeSaved(form) })}
          />
        )}
        {visible(history).length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">{history.length === 0 ? 'Sin antecedentes registrados.' : 'No hay antecedentes vigentes.'}</p>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {visible(history).map((item) => (
              <RecordCard
                key={item.id}
                title={item.title}
                badges={<Badge>{HISTORY_KIND_LABEL[item.kind]}</Badge>}
                lines={[item.occurred_on ? `Fecha aproximada: ${day.format(new Date(`${item.occurred_on}T12:00:00`))}` : '', item.detail ?? ''].filter(Boolean)}
                record={item}
                canManage={canManage}
                canConfirm={canConfirm}
                busy={busy}
                onEdit={() => setForm({ kind: 'history', item })}
                onConfirm={() => mutations.confirmHistory.mutate(item)}
                onChangeStatus={(change) => mutations.saveHistory.mutate({ item, input: historyInput(item), change })}
              />
            ))}
          </ul>
        )}
      </section>

      {closedCount > 0 && (
        <div>
          <Button variant="ghost" size="sm" onClick={() => setShowClosed((value) => !value)}>
            {showClosed ? 'Ocultar resueltos y corregidos' : `Ver resueltos y corregidos (${closedCount})`}
          </Button>
        </div>
      )}
    </div>
  )
}
