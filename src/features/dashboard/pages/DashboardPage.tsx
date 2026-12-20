import { usePermissions } from '../../../shared/auth'
import { useActiveBranch } from '../../../shared/branch'
import { Badge, Icon, StatCard } from '../../../shared/ui'
import { ConsultationsCard } from '../components/ConsultationsCard'
import { QuickActionsCard, type QuickAction } from '../components/QuickActionsCard'
import { StaysCard } from '../components/StaysCard'
import { dayLabel } from '../model/dayLabel'

const LAB_PERMISSIONS = ['lab.order.request', 'lab.order.process', 'lab.order.validate'] as const

const QUICK_ACTIONS: readonly (QuickAction & { permission: string })[] = [
  { permission: 'patients.patient.create', label: 'Registrar nuevo paciente', icon: 'person_add' },
  { permission: 'lab.order.request', label: 'Orden de laboratorio', icon: 'science' },
  { permission: 'pharmacy.prescription.issue', label: 'Emitir receta médica', icon: 'prescriptions' },
]

/**
 * Panel clínico. Cada bloque aparece solo si el usuario tiene el permiso del módulo que lo alimenta.
 * Las cifras son de demostración hasta que existan los módulos (ver demoData.ts).
 */
export function DashboardPage() {
  const { user, can, canAny } = usePermissions()
  const { active } = useActiveBranch()
  const branchName = active?.name ?? user?.organization?.name ?? 'la plataforma'

  const showAppointments = can('scheduling.appointment.view')
  const showStays = can('hospitalization.stay.monitor')
  const showLab = canAny(LAB_PERMISSIONS)
  const showVaccines = can('patients.patient.view')

  const actions = QUICK_ACTIONS.filter((action) => can(action.permission))

  const hasKpis = showAppointments || showStays || showLab || showVaccines

  return (
    <>
      <section className="flex flex-col justify-between gap-gutter-md sm:flex-row sm:items-end">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Panel clínico</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Resumen de actividad y turnos programados para hoy en {branchName}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm self-start sm:self-auto">
          <Badge tone="warning" title="Las cifras son de ejemplo hasta que existan los módulos">
            Datos de demostración
          </Badge>
          <div className="inline-flex items-center gap-gutter-sm rounded-full border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-xs">
            <Icon name="schedule" className="text-[18px] text-primary" />
            <span className="font-label text-label-md text-on-surface tabular-nums">
              {dayLabel(new Date(), user?.organization?.timezone)}
            </span>
          </div>
        </div>
      </section>

      {hasKpis ? (
        <section aria-label="Indicadores del día" className="grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 xl:grid-cols-4">
          {showAppointments && <StatCard title="Citas de hoy" icon="calendar_today" value={18} note="4 en espera" noteStyle="pill" />}
          {showStays && <StatCard title="Hospitalizados" icon="ward" value={6} note="2 en observación" />}
          {showLab && <StatCard title="Laboratorio" icon="biotech" value={5} note="Resultados por revisar" iconTone="tertiary" />}
          {showVaccines && <StatCard title="Vacunación" icon="vaccines" value={9} note="Dosis programadas" />}
        </section>
      ) : (
        <p className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg font-body text-body-md text-on-surface-variant">
          Tu rol no tiene indicadores clínicos en el panel. Usa el menú lateral para entrar a tus módulos.
        </p>
      )}

      {(showAppointments || showStays || actions.length > 0) && (
        <section className="grid grid-cols-1 items-start gap-gutter-lg xl:grid-cols-12">
          {showAppointments && <ConsultationsCard branchName={branchName} />}
          {(showStays || actions.length > 0) && (
            <div className="flex flex-col gap-gutter-lg xl:col-span-4">
              {showStays && <StaysCard />}
              {actions.length > 0 && <QuickActionsCard actions={actions} />}
            </div>
          )}
        </section>
      )}
    </>
  )
}
