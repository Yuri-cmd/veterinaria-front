import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, Modal, Spinner, Tabs } from '../../../shared/ui'
import { useFollowUps } from '../api'
import { FollowUpDetail } from '../components/FollowUpDetail'
import { NewFollowUpForm } from '../components/NewFollowUpForm'
import { showDate } from '../dates'

/**
 * Seguimientos de la sede, o de un paciente con `?paciente=`. Con `?consulta=` o `?plan=` el nuevo seguimiento
 * queda ligado a lo que lo originó.
 */
export function FollowUpsPage() {
  const [params] = useSearchParams()
  const patientId = params.get('paciente')
  const encounter = params.get('consulta')
  const plan = params.get('plan')
  const source = encounter ? { type: 'encounter', id: encounter } : plan ? { type: 'treatment_plan', id: plan } : null
  const { can } = usePermissions()
  const [tab, setTab] = useState<'pending' | 'closed'>('pending')
  const list = useFollowUps(tab, patientId)
  const [creating, setCreating] = useState(source !== null)
  const [selected, setSelected] = useState<string | null>(null)

  return (
    <section aria-labelledby="follow-ups-title" className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 id="follow-ups-title" className="font-headline text-headline-lg text-on-surface">Seguimientos</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {patientId ? 'Controles pendientes y pasados de este paciente.' : 'Controles por hacer. Para programar uno, abre la ficha del paciente y pulsa «Seguimiento».'}
          </p>
        </div>
        {patientId && can('followup.record.manage') && <Button onClick={() => setCreating(true)}>+ Nuevo seguimiento</Button>}
      </header>

      <Tabs label="Estado" value={tab} onChange={(value) => setTab(value === 'closed' ? 'closed' : 'pending')} items={[{ value: 'pending', label: 'Pendientes' }, { value: 'closed', label: 'Cerrados' }]} />

      {list.isLoading ? (
        <Spinner />
      ) : list.isError ? (
        <Alert tone="error">No se pudieron cargar los seguimientos.</Alert>
      ) : list.data?.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">{tab === 'pending' ? 'No hay seguimientos pendientes.' : 'Todavía no hay seguimientos cerrados.'}</p>
      ) : (
        <ul aria-label="Seguimientos" className="flex flex-col gap-gutter-sm">
          {list.data?.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-title text-title-md text-on-surface">
                  {item.patient.name} · {item.type_label}
                </span>
                <span className="font-body text-body-md text-on-surface-variant">
                  {[showDate(item.due_on), item.reason, item.assignee ?? (item.assignee_role === 'receptionist' ? 'Recepción' : 'Veterinarios')].join(' · ')}
                </span>
              </div>
              <div className="flex items-center gap-gutter-sm">
                {item.priority !== 'normal' && <Badge tone="warning">{item.priority === 'urgent' ? 'Urgente' : 'Prioridad alta'}</Badge>}
                {item.overdue && <Badge tone="danger">Vencido</Badge>}
                {item.result_label && <Badge tone="neutral">{item.result_label}</Badge>}
                <Button variant="secondary" size="sm" aria-label={`Abrir seguimiento de ${item.patient.name}: ${item.reason}`} onClick={() => setSelected(item.id)}>Abrir</Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {creating && patientId && can('followup.record.manage') && (
        <Modal label="Nuevo seguimiento" onClose={() => setCreating(false)}>
          <NewFollowUpForm patientId={patientId} source={source} onDone={() => setCreating(false)} />
        </Modal>
      )}
      {selected && (
        <Modal label="Seguimiento" onClose={() => setSelected(null)}>
          <FollowUpDetail id={selected} onClose={() => setSelected(null)} />
        </Modal>
      )}
    </section>
  )
}
