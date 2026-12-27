import { usePermissions } from '../../../shared/auth'
import { useCatalog } from '../../../shared/catalogs'
import { PatientAlertList } from '../../../shared/patients'
import { Alert, Badge, Spinner } from '../../../shared/ui'
import { useEmergencySummary, type Patient } from '../api'
import { SEVERITY_LABEL, nameOf } from '../labels'

const generatedAt = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' })

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="font-label text-label-md text-on-surface-variant">{label}</dt>
      <dd className="font-body text-body-lg text-on-surface">{children}</dd>
    </div>
  )
}

/** Resumen de una pantalla para una urgencia: quién es, a quién llamar y lo que no se debe pasar por alto. */
export function EmergencySummary({ patient }: { patient: Patient }) {
  const summary = useEmergencySummary(patient.id, true)
  const species = useCatalog('species').data ?? []
  const breeds = useCatalog('breed', patient.species).data ?? []
  const sexes = useCatalog('sex').data ?? []
  const canBackground = usePermissions().can('patients.background.view')

  if (summary.isPending) {
    return (
      <div className="flex justify-center p-gutter-xl">
        <Spinner label="Cargando el resumen" />
      </div>
    )
  }
  if (summary.isError || !summary.data) return <Alert tone="error">No se pudo cargar el resumen de emergencia. Intenta de nuevo.</Alert>

  const { patient: identity, owner, alerts, allergies, conditions, clinical_included: clinical } = summary.data
  const weight = identity.last_weight_kg === null ? null : `${Number(identity.last_weight_kg).toLocaleString('es-PE', { maximumFractionDigits: 3 })} kg`

  return (
    <section aria-label="Resumen de emergencia" className="flex flex-col gap-gutter-lg">
      <PatientAlertList alerts={alerts} />

      <dl className="grid gap-gutter-md sm:grid-cols-2 lg:grid-cols-3">
        <Row label="Especie y raza">
          {nameOf(species, identity.species)}
          {identity.breed ? ` · ${nameOf(breeds, identity.breed)}` : ''}
        </Row>
        <Row label="Sexo y edad">
          {identity.sex ? nameOf(sexes, identity.sex) : '—'}
          {identity.age ? ` · ${identity.age}` : ''}
        </Row>
        <Row label="Último peso">{weight ?? 'Sin pesajes'}</Row>
        <Row label="Color o señas">{identity.color ?? '—'}</Row>
        <Row label="Microchip">{identity.microchip ?? '—'}</Row>
        <Row label="A quién llamar">
          {owner === null ? (
            <span className="text-on-surface-variant">Sin titular identificado</span>
          ) : (
            <>
              {owner.full_name}
              {owner.phone ? (
                <>
                  {' · '}
                  <a href={`tel:${owner.phone}`} className="text-primary underline">
                    {owner.phone}
                  </a>
                </>
              ) : (
                <span className="text-on-surface-variant"> · sin teléfono visible</span>
              )}
            </>
          )}
        </Row>
      </dl>

      {canBackground && clinical ? (
        <div className="grid gap-gutter-lg sm:grid-cols-2">
          <section aria-labelledby="emergency-allergies" className="flex flex-col gap-gutter-xs">
            <h4 id="emergency-allergies" className="font-title text-title-md text-on-surface">Alergias vigentes</h4>
            {allergies.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">Ninguna registrada.</p>
            ) : (
              <ul className="flex flex-col gap-gutter-xs font-body text-body-md">
                {allergies.map((allergy) => (
                  <li key={allergy.substance} className="flex items-center gap-gutter-sm">
                    <span className="text-on-surface">{allergy.substance}</span>
                    <Badge tone={allergy.severity === 'mild' ? 'neutral' : allergy.severity === 'moderate' ? 'warning' : 'danger'}>{SEVERITY_LABEL[allergy.severity]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="emergency-conditions" className="flex flex-col gap-gutter-xs">
            <h4 id="emergency-conditions" className="font-title text-title-md text-on-surface">Condiciones crónicas</h4>
            {conditions.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">Ninguna registrada.</p>
            ) : (
              <ul className="flex list-inside list-disc flex-col gap-gutter-xs font-body text-body-md text-on-surface">
                {conditions.map((condition) => (
                  <li key={condition}>{condition}</li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <p className="font-body text-body-md text-on-surface-variant">Las alergias y los antecedentes clínicos solo los ven quienes tienen acceso a la información clínica.</p>
      )}

      <p className="font-label text-label-md text-on-surface-variant">Consultado {generatedAt.format(new Date(summary.data.generated_at))} · Cada consulta queda registrada.</p>
    </section>
  )
}
