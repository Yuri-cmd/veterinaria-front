import { useState } from 'react'
import { usePermissions } from '../../../shared/auth'
import { formMessage } from '../../../shared/api'
import { Alert, Badge, Button, Icon, Input, Modal, SegmentedControl } from '../../../shared/ui'
import {
  useDiagnosisSearch,
  useEncounterMutations,
  usePatientProblems,
  useProblemMutations,
  type Diagnosis,
  type DiagnosisKind,
  type EncounterDiagnosis,
} from '../api'

const RISK_TONE = { low: 'neutral', medium: 'warning', high: 'danger' } as const

function DiagnosisBadges({ diagnosis }: { diagnosis: Diagnosis }) {
  return (
    <>
      {diagnosis.is_zoonotic && <Badge tone="warning">Zoonosis</Badge>}
      {diagnosis.risk !== 'low' && <Badge tone={RISK_TONE[diagnosis.risk]}>Riesgo {diagnosis.risk_label.toLowerCase()}</Badge>}
    </>
  )
}

function Picker({ encounterId, species, taken, onDone }: { encounterId: string; species: string | null; taken: Set<string>; onDone: () => void }) {
  const { can } = usePermissions()
  const { addDiagnosis } = useEncounterMutations(encounterId)
  const [search, setSearch] = useState('')
  const [type, setType] = useState<DiagnosisKind>('presumptive')
  const results = useDiagnosisSearch(search, species, true)
  const message = formMessage(addDiagnosis.error)
  const kinds = [
    { value: 'presumptive', label: 'Presuntivo' },
    { value: 'differential', label: 'Diferencial' },
    ...(can('clinical.diagnosis.validate') ? [{ value: 'confirmed', label: 'Confirmado' }] : []),
  ]

  return (
    <div role="group" aria-label="Agregar diagnóstico" className="flex w-[min(92vw,40rem)] flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">Agregar diagnóstico</h2>
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-lg text-on-surface">Qué tan seguro estás</span>
        <SegmentedControl label="Certeza del diagnóstico" options={kinds} value={type} onChange={(next) => setType(next as DiagnosisKind)} />
        <span className="font-body text-body-md text-on-surface-variant">Solo lo confirmado pasa a los problemas del paciente.</span>
      </div>
      <Input aria-label="Buscar diagnóstico" autoFocus placeholder="Buscar por nombre o sinónimo…" value={search} onChange={(event) => setSearch(event.target.value)} />
      {message && <Alert tone="error">{message}</Alert>}
      <ul className="flex max-h-72 flex-col overflow-y-auto rounded-md border border-outline-variant">
        {(results.data ?? []).length === 0 && <li className="p-gutter-md font-body text-body-md text-on-surface-variant">{results.isLoading ? 'Buscando…' : 'No hay diagnósticos con ese nombre para esta especie.'}</li>}
        {(results.data ?? []).map((diagnosis) => (
          <li key={diagnosis.id} className="border-b border-outline-variant last:border-b-0">
            <button
              type="button"
              disabled={taken.has(diagnosis.id) || addDiagnosis.isPending}
              onClick={() => addDiagnosis.mutate({ diagnosis_id: diagnosis.id, type, is_primary: taken.size === 0 }, { onSuccess: onDone })}
              className="flex w-full flex-wrap items-center justify-between gap-gutter-sm p-gutter-md text-left hover:bg-surface-container-low disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="flex flex-col">
                <span className="font-title text-title-md text-on-surface">{diagnosis.name}</span>
                <span className="font-label text-label-md text-on-surface-variant">{taken.has(diagnosis.id) ? 'Ya está en esta consulta' : diagnosis.classification_label}</span>
              </span>
              <span className="flex flex-wrap gap-gutter-xs">
                <DiagnosisBadges diagnosis={diagnosis} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex justify-end">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}

function Row({ encounterId, row, readOnly }: { encounterId: string; row: EncounterDiagnosis; readOnly: boolean }) {
  const { can } = usePermissions()
  const { changeDiagnosis, removeDiagnosis } = useEncounterMutations(encounterId)
  const locked = row.type === 'confirmed' && !can('clinical.diagnosis.validate')

  return (
    <li className="flex flex-wrap items-center justify-between gap-gutter-sm rounded-md bg-surface-container-low p-gutter-md">
      <div className="flex flex-col">
        <span className="flex flex-wrap items-center gap-gutter-xs font-title text-title-md text-on-surface">
          {row.diagnosis.name}
          {row.is_primary && <Badge tone="success">Principal</Badge>}
        </span>
        <span className="flex flex-wrap items-center gap-gutter-xs font-label text-label-md text-on-surface-variant">
          <Badge tone={row.type === 'confirmed' ? 'success' : 'neutral'}>{row.type_label}</Badge>
          <DiagnosisBadges diagnosis={row.diagnosis} />
          {row.diagnosis.classification_label}
        </span>
      </div>
      {!readOnly && !locked && (
        <div className="flex flex-wrap items-center gap-gutter-xs">
          {!row.is_primary && (
            <Button variant="ghost" size="sm" disabled={changeDiagnosis.isPending} onClick={() => changeDiagnosis.mutate({ row: row.id, is_primary: true })}>
              Marcar principal
            </Button>
          )}
          {row.type !== 'confirmed' && can('clinical.diagnosis.validate') && (
            <Button variant="secondary" size="sm" disabled={changeDiagnosis.isPending} onClick={() => changeDiagnosis.mutate({ row: row.id, type: 'confirmed' })}>
              Confirmar
            </Button>
          )}
          <Button variant="danger-ghost" size="sm" aria-label={`Quitar ${row.diagnosis.name}`} disabled={removeDiagnosis.isPending} onClick={() => removeDiagnosis.mutate(row.id)}>
            Quitar
          </Button>
        </div>
      )}
    </li>
  )
}

/** Problemas activos del paciente: lo confirmado en cualquier consulta, hasta que se resuelve. */
function Problems({ patientId }: { patientId: string }) {
  const { can } = usePermissions()
  const problems = usePatientProblems(patientId)
  const { resolve } = useProblemMutations(patientId)
  const active = (problems.data ?? []).filter((problem) => problem.status === 'active')
  if (active.length === 0) return null

  return (
    <section aria-labelledby="patient-problems" className="flex flex-col gap-gutter-xs">
      <h3 id="patient-problems" className="font-title text-title-md text-on-surface">
        Problemas activos del paciente
      </h3>
      <ul className="flex flex-col gap-gutter-xs">
        {active.map((problem) => (
          <li key={problem.id} className="flex flex-wrap items-center justify-between gap-gutter-sm font-body text-body-md text-on-surface">
            <span>
              {problem.diagnosis.name} <span className="text-on-surface-variant">· desde {new Date(problem.onset_date + 'T00:00').toLocaleDateString('es-PE', { dateStyle: 'medium' })}</span>
            </span>
            {can('clinical.diagnosis.validate') && (
              <Button variant="ghost" size="sm" disabled={resolve.isPending} onClick={() => resolve.mutate(problem.id)}>
                Marcar resuelto
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Diagnósticos de la consulta con un «+» para agregar desde el catálogo. Anotar un diagnóstico no genera recetas ni órdenes. */
export function DiagnosisPanel({
  encounterId,
  patientId,
  species,
  rows,
  readOnly,
}: {
  encounterId: string
  patientId: string | null
  species: string | null
  rows: EncounterDiagnosis[]
  readOnly: boolean
}) {
  const [open, setOpen] = useState(false)

  return (
    <section aria-labelledby="consultation-diagnoses" className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 id="consultation-diagnoses" className="font-title text-title-md text-on-surface">
          Diagnósticos
        </h2>
        {!readOnly && (
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            <Icon name="add" className="text-[18px]" />
            Agregar diagnóstico
          </Button>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Aún no hay diagnósticos. Puedes dejar solo la impresión clínica en texto.</p>
      ) : (
        <ul className="flex flex-col gap-gutter-sm">
          {rows.map((row) => (
            <Row key={row.id} encounterId={encounterId} row={row} readOnly={readOnly} />
          ))}
        </ul>
      )}
      {patientId && <Problems patientId={patientId} />}
      {open && (
        <Modal label="Agregar diagnóstico" onClose={() => setOpen(false)}>
          <Picker encounterId={encounterId} species={species} taken={new Set(rows.map((row) => row.diagnosis.id))} onDone={() => setOpen(false)} />
        </Modal>
      )}
    </section>
  )
}
