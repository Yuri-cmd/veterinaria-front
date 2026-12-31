import { useState } from 'react'
import { useNavigate } from 'react-router'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, Modal, Select, Spinner } from '../../../shared/ui'
import { useDue, type DueItem } from '../api'
import { showDate } from '../dates'
import { ConfirmForm } from './RecordDialogs'

const RANGES = [
  { value: '0', label: 'Vencidos y de hoy' },
  { value: '7', label: 'Próximos 7 días' },
  { value: '30', label: 'Próximos 30 días' },
  { value: '90', label: 'Próximos 90 días' },
]

/** A quién hay que llamar: refuerzos vencidos y por vencer de la sede. */
export function DueList() {
  const { can } = usePermissions()
  const navigate = useNavigate()
  const [days, setDays] = useState('30')
  const due = useDue(Number(days), true)
  const [selected, setSelected] = useState<DueItem | null>(null)

  return (
    <div className="flex flex-col gap-gutter-md">
      <Select aria-label="Plazo" options={RANGES} value={days} onChange={setDays} className="max-w-xs" />
      {due.isLoading ? (
        <Spinner />
      ) : due.isError ? (
        <Alert tone="error">No se pudo cargar la lista.</Alert>
      ) : due.data?.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">No hay refuerzos pendientes en este plazo.</p>
      ) : (
        <ul aria-label="Refuerzos pendientes" className="flex flex-col gap-gutter-sm">
          {due.data?.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-title text-title-md text-on-surface">
                  {item.patient.name} · {item.product_name}
                </span>
                <span className="font-body text-body-md text-on-surface-variant">
                  {showDate(item.due_on)}
                  {item.owner ? ` · ${item.owner.name}${item.owner.phone ? ` · ${item.owner.phone}` : ' · sin teléfono'}` : ' · sin titular'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-sm">
                {item.reminder && <Badge tone={item.reminder.status === 'sent' ? 'success' : item.reminder.status === 'queued' ? 'neutral' : 'warning'}>{item.reminder.label}</Badge>}
                {item.overdue ? <Badge tone="danger">Vencido</Badge> : <Badge tone={item.confirmed ? 'success' : 'neutral'}>{item.confirmed ? 'Confirmado' : 'Sugerido'}</Badge>}
                {can('preventive.schedule.manage') && <Button variant="secondary" size="sm" onClick={() => setSelected(item)}>Confirmar fecha</Button>}
                <Button variant="ghost" size="sm" aria-label={`Ver carné de ${item.patient.name}`} onClick={() => void navigate(`/preventiva?paciente=${item.patient.id}`)}>Ver carné</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {selected && (
        <Modal label="Fecha del refuerzo" onClose={() => setSelected(null)}>
          <ConfirmForm schedule={selected} onDone={() => setSelected(null)} />
        </Modal>
      )}
    </div>
  )
}
