import { useState } from 'react'
import { useNavigate } from 'react-router'
import { usePermissions } from '../../../shared/auth'
import { PatientAlertList, usePatientAlerts } from '../../../shared/patients'
import { Alert, Badge, Button, FormField, Input, Modal, SegmentedControl, Select, Spinner } from '../../../shared/ui'
import { doseUnitLabel } from '../prescriptionsApi'
import { usePatientHistory, usePatientProblems, useEncounterForm, type ActiveMedication, type HistoryFilters } from '../api'
import { describeVitals } from '../vitals'
import { AttachmentsSection } from '../../../shared/attachments'
import { ReactionList } from './ReactionList'
import { TreatmentPlansSection } from './TreatmentPlansSection'
import { ExportHistoryForm } from './ExportHistoryForm'
import { WeightChart } from './WeightChart'

const NO_FILTERS: HistoryFilters = { kind: '', status: '', from: '', to: '', diagnosis: '', staff_id: '' }
const STATUS = [
  { value: '', label: 'Todas' },
  { value: 'closed', label: 'Cerradas' },
  { value: 'draft', label: 'En curso' },
]

function medicationLine(row: ActiveMedication): string {
  const every = row.frequency_hours === null ? '' : ` cada ${row.frequency_hours} h`
  return `${row.dose_amount} ${doseUnitLabel(row.dose_unit)}${every}`
}

const when = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { dateStyle: 'long' })

/** Historia clínica del paciente: resumen arriba y la línea de tiempo de sus consultas, con filtros. */
export function PatientHistoryView({ patientId, onBack }: { patientId: string; onBack: () => void }) {
  const { can } = usePermissions()
  const navigate = useNavigate()
  const [filters, setFilters] = useState<HistoryFilters>(NO_FILTERS)
  const [exporting, setExporting] = useState(false)
  const history = usePatientHistory(patientId, filters)
  const problems = usePatientProblems(patientId)
  const alerts = usePatientAlerts(patientId)
  const definition = useEncounterForm()
  const data = history.data
  const activeProblems = (problems.data ?? []).filter((problem) => problem.status === 'active')
  const filtered = Object.values(filters).some((value) => value !== '')
  const set = (name: keyof HistoryFilters, value: string) => setFilters((current) => ({ ...current, [name]: value }))

  if (history.isLoading) return <Spinner />
  if (history.isError || !data) return <Alert tone="error">No se pudo cargar la historia clínica.</Alert>

  const events = [
    ...data.encounters.map((encounter) => ({ at: encounter.occurred_at, encounter, prescription: null, document: null })),
    ...data.prescriptions.map((prescription) => ({ at: prescription.occurred_at, encounter: null, prescription, document: null })),
    ...(data.documents ?? []).map((document) => ({ at: document.occurred_at, encounter: null, prescription: null, document })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  const staff = [{ value: '', label: 'Todos los profesionales' }, ...data.staff_options.map((option) => ({ value: option.id, label: option.name }))]
  const kinds = [{ value: '', label: 'Todos los tipos' }, ...Object.entries(definition.data?.kinds ?? {}).map(([value, label]) => ({ value, label }))]

  return (
    <section aria-labelledby="history-title" className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-sm">
        <Button variant="secondary" size="sm" onClick={onBack} className="self-start">
          ‹ Volver a las consultas
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 id="history-title" className="font-headline text-headline-lg text-on-surface">
              Historia clínica de {data.patient.name ?? 'paciente'}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {data.patient.code} · {data.total === 0 ? 'Sin consultas todavía' : `${data.total} ${data.total === 1 ? 'consulta' : 'consultas'}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {can('records.record.export') && data.encounters.some((encounter) => encounter.status === 'closed') && (
              <Button variant="secondary" onClick={() => setExporting(true)}>
                Exportar historia
              </Button>
            )}
            {can('clinical.encounter.edit') && data.patient.status === 'active' && <Button onClick={() => void navigate(`/historias?paciente=${patientId}`)}>Iniciar consulta</Button>}
          </div>
        </div>
      </header>

      <PatientAlertList alerts={alerts.data ?? []} />

      <div className="grid gap-gutter-md lg:grid-cols-2">
        <section aria-labelledby="history-problems" className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
          <h2 id="history-problems" className="font-title text-title-md text-on-surface">
            Problemas activos
          </h2>
          {activeProblems.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">Sin problemas activos confirmados.</p>
          ) : (
            <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-on-surface">
              {activeProblems.map((problem) => (
                <li key={problem.id}>
                  {problem.diagnosis.name} <span className="text-on-surface-variant">· desde {when(problem.onset_date + 'T00:00')}</span>
                </li>
              ))}
            </ul>
          )}
          <h2 className="font-title text-title-md text-on-surface">Últimos signos vitales</h2>
          {data.latest_vitals ? (
            <p className="font-body text-body-md text-on-surface">
              {describeVitals(data.latest_vitals)} <span className="text-on-surface-variant">· {when(data.latest_vitals.measured_at)}</span>
            </p>
          ) : (
            <p className="font-body text-body-md text-on-surface-variant">Aún no hay signos vitales.</p>
          )}
        </section>
        <section aria-labelledby="history-weight" className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
          <h2 id="history-weight" className="font-title text-title-md text-on-surface">
            Peso
          </h2>
          <WeightChart points={data.weights} />
        </section>
      </div>

      <section aria-labelledby="history-medication" className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
        <h2 id="history-medication" className="font-title text-title-md text-on-surface">
          Medicación activa
        </h2>
        {data.active_medications.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">Sin medicación en curso.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-outline-variant">
            {data.active_medications.map((row) => (
              <li key={row.item_id} className="flex flex-col gap-gutter-xs py-gutter-sm font-body text-body-md text-on-surface">
                <span>
                  <strong>{row.medication ?? 'Medicamento'}</strong> · {medicationLine(row)} · {row.route}
                </span>
                <span className="text-on-surface-variant">
                  Receta {row.prescription_code ?? ''} · desde {when(row.started_at)}
                  {row.ends_at ? ` hasta ${when(row.ends_at)}` : ' · sin fecha de término'}
                  {row.last_administration ? ` · última toma: ${row.last_administration.status_label.toLowerCase()} el ${when(row.last_administration.at)}` : ' · sin tomas registradas'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <TreatmentPlansSection patientId={patientId} />

      <ReactionList reactions={data.adverse_reactions ?? []} />

      <AttachmentsSection patientId={patientId} />

      <section aria-labelledby="history-timeline" className="flex flex-col gap-gutter-md">
        <h2 id="history-timeline" className="font-title text-title-lg text-on-surface">
          Línea de tiempo
        </h2>
        <div className="flex flex-wrap items-end gap-gutter-md">
          <div className="w-52">
            <Select aria-label="Tipo de consulta" options={kinds} value={filters.kind} onChange={(value) => set('kind', value)} />
          </div>
          <div className="w-60">
            <Select aria-label="Profesional" options={staff} value={filters.staff_id} onChange={(value) => set('staff_id', value)} />
          </div>
          <SegmentedControl label="Estado de las consultas" options={STATUS} value={filters.status} onChange={(value) => set('status', value)} />
          <div className="w-44">
            <FormField label="Desde">{(controlProps) => <Input {...controlProps} type="date" value={filters.from} onChange={(event) => set('from', event.target.value)} />}</FormField>
          </div>
          <div className="w-44">
            <FormField label="Hasta">{(controlProps) => <Input {...controlProps} type="date" min={filters.from} value={filters.to} onChange={(event) => set('to', event.target.value)} />}</FormField>
          </div>
          <div className="w-64">
            <FormField label="Diagnóstico">
              {(controlProps) => <Input {...controlProps} placeholder="Por nombre o sinónimo" value={filters.diagnosis} onChange={(event) => set('diagnosis', event.target.value)} />}
            </FormField>
          </div>
          {filtered && (
            <Button variant="ghost" onClick={() => setFilters(NO_FILTERS)}>
              Quitar filtros
            </Button>
          )}
        </div>
        {events.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">{filtered ? 'Nada coincide con esos filtros.' : 'Este paciente aún no tiene consultas, recetas ni documentos.'}</p>
        ) : (
          <ol aria-label="Eventos del paciente" className="flex flex-col gap-gutter-sm border-l-2 border-outline-variant pl-gutter-md">
            {events.map(({ encounter, prescription, document }) =>
              document ? (
                <li key={document.id} className="flex flex-wrap items-start justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-title text-title-md text-on-surface">
                      {when(document.occurred_at)} <span className="font-body text-body-md text-on-surface-variant">· Documento</span>
                    </span>
                    <span className="font-body text-body-md text-on-surface-variant">
                      {document.code} · {document.title}
                    </span>
                  </div>
                  <Badge tone={document.status === 'void' ? 'danger' : 'success'}>{document.status_label}</Badge>
                </li>
              ) : prescription ? (
                <li key={prescription.id} className="flex flex-wrap items-start justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-title text-title-md text-on-surface">
                      {when(prescription.occurred_at)} <span className="font-body text-body-md text-on-surface-variant">· Receta</span>
                    </span>
                    <span className="font-body text-body-md text-on-surface-variant">
                      {prescription.code}
                      {prescription.version > 1 ? ` v${prescription.version}` : ''} · {prescription.staff ?? 'sin profesional'} · {prescription.medications.join(', ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-gutter-sm">
                    <Badge tone={prescription.status === 'void' ? 'danger' : 'success'}>{prescription.status_label}</Badge>
                    {prescription.encounter_id && (
                      <Button variant="secondary" size="sm" aria-label={`Ver la receta ${prescription.code ?? ''}`} onClick={() => void navigate(`/historias?consulta=${prescription.encounter_id}`)}>
                        Ver
                      </Button>
                    )}
                  </div>
                </li>
              ) : encounter && (
              <li key={encounter.id} className="flex flex-wrap items-start justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-title text-title-md text-on-surface">
                    {when(encounter.occurred_at)} <span className="font-body text-body-md text-on-surface-variant">· {encounter.kind_label}</span>
                  </span>
                  <span className="font-body text-body-md text-on-surface-variant">
                    {encounter.code} · {encounter.staff ?? 'sin profesional'} · {encounter.reason ?? 'Sin motivo'}
                  </span>
                  {encounter.diagnoses.length > 0 && (
                    <span className="flex flex-wrap gap-gutter-xs">
                      {encounter.diagnoses.map((diagnosis) => (
                        <Badge key={diagnosis.id} tone={diagnosis.type === 'confirmed' ? 'success' : 'neutral'}>
                          {diagnosis.name} · {diagnosis.type_label}
                        </Badge>
                      ))}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-gutter-sm">
                  {encounter.is_late && <Badge tone="danger">Registro tardío</Badge>}
                  <Badge tone={encounter.status === 'closed' ? 'success' : 'warning'}>{encounter.status_label}</Badge>
                  <Button variant="secondary" size="sm" aria-label={`${encounter.status === 'closed' ? 'Ver' : 'Continuar'} la consulta del ${when(encounter.occurred_at)}`} onClick={() => void navigate(`/historias?consulta=${encounter.id}`)}>
                    {encounter.status === 'closed' ? 'Ver' : 'Continuar'}
                  </Button>
                </div>
              </li>
              ),
            )}
          </ol>
        )}
      </section>
      {exporting && (
        <Modal label="Exportar historia clínica" onClose={() => setExporting(false)}>
          <ExportHistoryForm patientId={patientId} onDone={() => setExporting(false)} onCancel={() => setExporting(false)} />
        </Modal>
      )}
    </section>
  )
}
