import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, SegmentedControl, Spinner } from '../../../shared/ui'
import { clinicalMessage, useEncounterMutations, useEncounters, type EncounterStatus, type EncounterSummary } from '../api'
import { BlankConsultationButton } from '../components/BlankConsultationButton'
import { ConsultationEditor } from '../components/ConsultationEditor'
import { PatientHistoryView } from '../components/PatientHistoryView'

const FILTERS = [
  { value: 'draft', label: 'En curso' },
  { value: 'closed', label: 'Cerradas' },
  { value: 'all', label: 'Todas' },
]

const formatWhen = (iso: string) => new Date(iso).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' })

/** Abre la consulta de una admisión o de un paciente y lleva a su pantalla. Abrir dos veces devuelve la misma. */
function OpenEncounter({ admissionId, patientId, onBack }: { admissionId: string | null; patientId: string | null; onBack: () => void }) {
  const navigate = useNavigate()
  const { open } = useEncounterMutations(null)
  const { mutate, isError, error } = open
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    mutate(admissionId ? { admission_id: admissionId } : { patient_id: patientId ?? '' }, {
      onSuccess: (encounter) => void navigate(`/historias?consulta=${encounter.id}`, { replace: true }),
    })
  }, [admissionId, patientId, mutate, navigate])

  if (isError) {
    return (
      <div className="flex flex-col items-start gap-gutter-md">
        <Alert tone="error">{clinicalMessage(error) ?? 'No se pudo abrir la consulta.'}</Alert>
        <Button variant="secondary" onClick={onBack}>
          Volver
        </Button>
      </div>
    )
  }

  return <Spinner />
}

function EncounterRow({ encounter, onOpen }: { encounter: EncounterSummary; onOpen: () => void }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-title text-title-md text-on-surface">
          {encounter.patient?.name ?? 'Paciente'} <span className="font-body text-body-md text-on-surface-variant">· {encounter.kind_label}</span>
        </span>
        <span className="font-body text-body-md text-on-surface-variant">
          {encounter.code} · {encounter.client?.name ?? 'sin titular'} · {encounter.reason ?? 'Sin motivo todavía'} · {formatWhen(encounter.occurred_at)}
        </span>
      </div>
      <div className="flex items-center gap-gutter-sm">
        {encounter.is_late && <Badge tone="danger">Registro tardío</Badge>}
        <Badge tone={encounter.status === 'closed' ? 'success' : 'warning'}>{encounter.status_label}</Badge>
        <Button variant="secondary" size="sm" onClick={onOpen} aria-label={`${encounter.status === 'closed' ? 'Ver' : 'Continuar'} la consulta de ${encounter.patient?.name ?? 'paciente'}`}>
          {encounter.status === 'closed' ? 'Ver' : 'Continuar'}
        </Button>
      </div>
    </li>
  )
}

/** Historias clínicas: las consultas de la sede. Desde aquí se continúa una en curso o se consulta una cerrada. */
export function ClinicalPage() {
  const { can } = usePermissions()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [filter, setFilter] = useState<EncounterStatus | 'all'>('draft')
  const list = useEncounters(filter)
  const consulta = params.get('consulta')
  const admision = params.get('admision')
  const paciente = params.get('paciente')
  const historia = params.get('historia')
  const back = () => void navigate('/historias')

  if (historia) return <PatientHistoryView key={historia} patientId={historia} onBack={back} />
  if (consulta) return <ConsultationEditor key={consulta} id={consulta} onBack={back} />
  if ((admision || paciente) && can('clinical.encounter.edit')) return <OpenEncounter admissionId={admision} patientId={paciente} onBack={back} />

  const items = list.data ?? []

  return (
    <section aria-labelledby="clinical-title" className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col items-start gap-gutter-xs">
        <h1 id="clinical-title" className="font-headline text-headline-lg text-on-surface">
          Historias clínicas
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Las consultas de esta sede. Para atender a un paciente, ábrelo desde Admisión (Atender) o desde su ficha en Pacientes.
        </p>
        <BlankConsultationButton />
      </header>

      <SegmentedControl label="Estado de las consultas" options={FILTERS} value={filter} onChange={(next) => setFilter(next as EncounterStatus | 'all')} />

      {list.isError && <Alert tone="error">No se pudieron cargar las consultas. Inténtalo de nuevo.</Alert>}
      {list.isLoading ? (
        <Spinner />
      ) : items.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">
          {filter === 'draft' ? 'No hay consultas en curso.' : filter === 'closed' ? 'Todavía no hay consultas cerradas.' : 'Todavía no hay consultas.'}
        </p>
      ) : (
        <ul aria-label="Consultas" className="flex flex-col gap-gutter-sm">
          {items.map((encounter) => (
            <EncounterRow key={encounter.id} encounter={encounter} onOpen={() => void navigate(`/historias?consulta=${encounter.id}`)} />
          ))}
        </ul>
      )}
    </section>
  )
}
