import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { usePermissions } from '../../../shared/auth'
import { Tabs } from '../../../shared/ui'
import { CatalogPanel } from '../components/CatalogPanel'
import { DueList } from '../components/DueList'
import { PatientRecord } from '../components/PatientRecord'

/** Carné de un paciente (`?paciente=`) o, sin paciente, los refuerzos pendientes y el catálogo. */
export function PreventivePage() {
  const [params] = useSearchParams()
  const patientId = params.get('paciente')
  const { can } = usePermissions()
  const [tab, setTab] = useState('due')

  if (patientId) return <PatientRecord patientId={patientId} />

  return (
    <section aria-labelledby="preventive-title" className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-xs">
        <h1 id="preventive-title" className="font-headline text-headline-lg text-on-surface">Vacunas y desparasitación</h1>
        <p className="font-body text-body-md text-on-surface-variant">Para registrar una aplicación, abre la ficha del paciente y pulsa «Vacunas».</p>
      </header>
      {can('preventive.protocol.manage') && <Tabs label="Secciones" value={tab} onChange={setTab} items={[{ value: 'due', label: 'Pendientes' }, { value: 'catalog', label: 'Catálogo y protocolos' }]} />}
      {tab === 'catalog' && can('preventive.protocol.manage') ? <CatalogPanel /> : <DueList />}
    </section>
  )
}
