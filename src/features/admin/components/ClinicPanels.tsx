import { useState } from 'react'
import { usePermissions, useSession } from '../../../shared/auth'
import { Alert, Badge, Button, SegmentedControl, Spinner } from '../../../shared/ui'
import { useClinicPlan, useIdleLockMutation, type ModuleStatus, type UsageLimit } from '../api'
import { formMessage } from '../errors'
import { SupportAccessList } from './SupportAccessList'

const CURRENCIES: Record<string, string> = { PEN: 'Soles (S/)', USD: 'Dólares (US$)' }

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-gutter-xs">
      <dt className="font-label text-label-md text-on-surface-variant">{label}</dt>
      <dd className="font-body text-body-lg text-on-surface">{value}</dd>
    </div>
  )
}

/** Datos de la clínica, solo para leer: se corrigen con soporte, porque dependen de su razón social ante SUNAT. */
export function ClinicDataPanel() {
  const organization = useSession().data?.organization
  if (!organization) return null

  return (
    <div className="flex flex-col gap-gutter-md">
      <dl className="grid grid-cols-1 gap-gutter-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg sm:grid-cols-2">
        <Fact label="Nombre de la clínica" value={organization.name} />
        <Fact label="RUC" value={organization.ruc ?? 'Sin RUC'} />
        <Fact label="Zona horaria" value={organization.timezone === 'America/Lima' ? 'Lima (Perú)' : organization.timezone} />
        <Fact label="Moneda" value={CURRENCIES[organization.currency] ?? organization.currency} />
      </dl>
      <p className="font-body text-body-md text-on-surface-variant">
        ¿Algún dato está mal? Pídele a soporte que lo corrija: no se cambia desde aquí para no afectar tus comprobantes.
      </p>
    </div>
  )
}

const LOCK_OPTIONS = [
  { value: '0', label: 'Nunca' },
  { value: '5', label: '5 min' },
  { value: '10', label: '10 min' },
  { value: '15', label: '15 min' },
  { value: '30', label: '30 min' },
  { value: '60', label: '1 hora' },
] as const

/** Cuánto tiempo sin usar el sistema antes de pedir PIN o contraseña. Protege los equipos compartidos del consultorio. */
export function ClinicSecurityPanel() {
  const canManage = usePermissions().can('admin.organization.manage')
  const current = useSession().data?.security.idle_lock_minutes ?? 0
  const mutation = useIdleLockMutation()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const value = LOCK_OPTIONS.some((option) => option.value === String(current)) ? String(current) : null

  const change = (next: string) => {
    setError(null)
    setSaved(false)
    mutation.mutate(Number(next), {
      onSuccess: () => setSaved(true),
      onError: (failure) => setError(formMessage(failure)),
    })
  }

  return (
    <div className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <h2 className="font-title text-title-lg text-on-surface">Bloqueo por inactividad</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Si nadie toca la pantalla durante este tiempo, se bloquea y pide el PIN o la contraseña. Útil en equipos compartidos.
        </p>
      </div>
      <SegmentedControl
        label="Bloquear la pantalla después de"
        options={LOCK_OPTIONS}
        value={value}
        onChange={change}
        disabled={!canManage || mutation.isPending}
      />
      {saved && <Alert tone="info">Listo. Se aplica en todos los equipos de tu clínica.</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      {!canManage && <p className="font-body text-body-md text-on-surface-variant">Solo la administración puede cambiarlo.</p>}
    </div>
  )
}

/** Seguridad de la clínica: el bloqueo por inactividad y, para quien administra, los accesos de soporte. */
export function ClinicSecurityView() {
  const canManage = usePermissions().can('admin.organization.manage')

  return (
    <div className="flex flex-col gap-gutter-lg">
      <ClinicSecurityPanel />
      {canManage && <SupportAccessList />}
    </div>
  )
}

const STATUS: Record<ModuleStatus, { label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  active: { label: 'Incluido', tone: 'success' },
  read_only: { label: 'Solo lectura', tone: 'warning' },
  none: { label: 'No contratado', tone: 'neutral' },
}

function UsageBar({ label, usage, unit }: { label: string; usage: UsageLimit; unit?: string }) {
  const limit = usage.limit
  const used = usage.used
  const percent = limit && used !== null ? Math.min(100, Math.round((used / limit) * 100)) : 0
  const full = limit !== null && used !== null && used >= limit

  return (
    <div className="flex flex-col gap-gutter-xs">
      <div className="flex items-baseline justify-between gap-gutter-sm">
        <span className="font-label text-label-lg text-on-surface">{label}</span>
        <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
          {used ?? '—'} de {limit === null ? 'ilimitado' : `${limit}${unit ?? ''}`}
        </span>
      </div>
      {limit !== null && (
        <div
          role="progressbar"
          aria-label={`${label}: ${percent}%`}
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 overflow-hidden rounded-full bg-surface-container"
        >
          <div className={full ? 'h-full bg-tertiary' : 'h-full bg-primary'} style={{ width: `${percent}%` }} />
        </div>
      )}
      {full && <p className="font-label text-label-md text-on-surface-variant">Llegaste al límite de tu plan. Para agregar más, pide ampliarlo a soporte.</p>}
    </div>
  )
}

/** Plan contratado: cuánto se usa y qué módulos incluye. Cambiarlo es de la plataforma, no de la clínica. */
export function ClinicPlanPanel() {
  const plan = useClinicPlan()

  if (plan.isPending) return <Spinner label="Cargando tu plan" />
  if (plan.isError) return <Alert tone="error">No se pudo cargar el plan. Inténtalo de nuevo.</Alert>

  const { data } = plan
  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
        <div className="flex items-center gap-gutter-sm">
          <h2 className="font-title text-title-lg text-on-surface">Plan {data.plan_label}</h2>
          <Badge tone="success">Vigente</Badge>
        </div>
        <UsageBar label="Sedes" usage={data.limits.branches} />
        <UsageBar label="Usuarios activos" usage={data.limits.users} />
        {data.limits.storage_mb.limit !== null && <UsageBar label="Almacenamiento" usage={{ used: null, limit: data.limits.storage_mb.limit }} unit=" MB" />}
      </div>

      <div className="flex flex-col gap-gutter-sm">
        <h2 className="font-title text-title-lg text-on-surface">Módulos</h2>
        <ul className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
          {data.modules.map((module) => (
            <li
              key={module.key}
              className="flex items-center justify-between gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm"
            >
              <span className="font-body text-body-md text-on-surface">{module.label}</span>
              <Badge tone={STATUS[module.status].tone}>{STATUS[module.status].label}</Badge>
            </li>
          ))}
        </ul>
        <p className="font-body text-body-md text-on-surface-variant">
          «Solo lectura» significa que puedes consultar lo registrado, pero no agregar nada nuevo. ¿Quieres contratar otro módulo? Habla con soporte.
        </p>
      </div>
      <div>
        <Button variant="secondary" size="sm" disabled>
          Ampliar plan (con soporte)
        </Button>
      </div>
    </div>
  )
}
