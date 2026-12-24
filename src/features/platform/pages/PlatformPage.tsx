import { useState } from 'react'
import { Alert, Badge, Spinner, Button } from '../../../shared/ui'
import { usePlatformClinics, type CreatedClinic, type PlatformClinic, type UsageLimit } from '../api'
import { ClinicPlanEditor } from '../components/ClinicPlanEditor'
import { ClinicCreated, NewClinicForm } from '../components/NewClinicForm'

function usage(value: UsageLimit): string {
  return `${value.used ?? 0} de ${value.limit ?? 'ilimitado'}`
}

/** Clínicas de la plataforma: quién tiene qué plan y cuánto usa. Solo para el personal de soporte (`platform.plans.manage`). */
export function PlatformPage() {
  const clinics = usePlatformClinics()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState<CreatedClinic | null>(null)
  const selected: PlatformClinic | undefined = clinics.data?.data.find((clinic) => clinic.id === selectedId)

  return (
    <section className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-end justify-between gap-gutter-md">
        <span className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Clínicas</h1>
          <p className="font-body text-body-md text-on-surface-variant">Planes y módulos contratados por cada clínica.</p>
        </span>
        {!creating && !created && !selected && <Button onClick={() => setCreating(true)}>Nueva clínica</Button>}
      </header>

      {creating && (
        <NewClinicForm
          onCancel={() => setCreating(false)}
          onCreated={(clinic) => {
            setCreating(false)
            setCreated(clinic)
          }}
        />
      )}
      {created && <ClinicCreated clinic={created} onDone={() => setCreated(null)} />}

      {clinics.isPending && <Spinner label="Cargando clínicas" />}
      {clinics.isError && <Alert tone="error">No se pudieron cargar las clínicas. Inténtalo de nuevo.</Alert>}

      {clinics.data && selected && <ClinicPlanEditor clinic={selected} onBack={() => setSelectedId(null)} />}

      {clinics.data && !selected && !creating && !created && (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
          <table aria-label="Clínicas" className="w-full text-left">
            <thead>
              <tr className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
                <th scope="col" className="px-gutter-md py-gutter-sm">Clínica</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Plan</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Sedes</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Usuarios</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Módulos</th>
                <th scope="col" className="px-gutter-md py-gutter-sm"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody className="font-body text-body-md text-on-surface">
              {clinics.data.data.map((clinic) => (
                <tr key={clinic.id} className="border-b border-outline-variant last:border-b-0">
                  <td className="px-gutter-md py-gutter-sm">
                    <div className="flex flex-col">
                      <span className="font-title text-title-md">{clinic.name}</span>
                      <span className="font-mono text-mono-md text-on-surface-variant">{clinic.ruc ?? 'Sin RUC'}</span>
                    </div>
                  </td>
                  <td className="px-gutter-md py-gutter-sm"><Badge tone="success">{clinic.plan_label}</Badge></td>
                  <td className="px-gutter-md py-gutter-sm tabular-nums">{usage(clinic.branches)}</td>
                  <td className="px-gutter-md py-gutter-sm tabular-nums">{usage(clinic.users)}</td>
                  <td className="px-gutter-md py-gutter-sm tabular-nums">
                    {clinic.modules_enabled} de {clinics.data.meta.modules_total}
                  </td>
                  <td className="px-gutter-md py-gutter-sm text-right">
                    <Button variant="ghost" size="sm" aria-label={`Gestionar ${clinic.name}`} onClick={() => setSelectedId(clinic.id)}>
                      Gestionar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
