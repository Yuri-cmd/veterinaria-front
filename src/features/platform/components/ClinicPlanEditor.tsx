import { useState } from 'react'
import { platformMessage, usePlatformCatalog, usePlatformClinicPlan, usePlatformPlanMutations, type PlatformClinic } from '../api'
import { Alert, Badge, Button, Spinner, Switch } from '../../../shared/ui'
import { SupportAccessOpener } from './SupportAccessOpener'

interface Props {
  clinic: PlatformClinic
  onBack: () => void
}

/** Plan y módulos de una clínica. Cambiar de plan no borra nada: lo que ya no incluye pasa a solo lectura. */
export function ClinicPlanEditor({ clinic, onBack }: Props) {
  const catalog = usePlatformCatalog()
  const current = usePlatformClinicPlan(clinic.id)
  const mutations = usePlatformPlanMutations(clinic.id)
  const [target, setTarget] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (catalog.isPending || current.isPending) return <Spinner label="Cargando el plan de la clínica" />
  if (catalog.isError || current.isError) return <Alert tone="error">No se pudo cargar el plan de la clínica.</Alert>

  const { plans, features } = catalog.data
  const labelOf = (key: string) => features.find((feature) => feature.key === key)?.label ?? key
  const plan = current.data
  const enabled = new Set(plan.enabled)
  const readOnly = new Set(plan.read_only)
  const targetPlan = plans.find((entry) => entry.key === target)
  const toReadOnly = targetPlan ? plan.enabled.filter((feature) => !targetPlan.features.includes(feature)) : []

  const confirmPlan = () => {
    if (!target) return
    setError(null)
    mutations.setPlan.mutate(target, {
      onSuccess: () => setTarget(null),
      onError: (failure) => setError(platformMessage(failure)),
    })
  }

  const toggle = (feature: string, on: boolean) => {
    setError(null)
    mutations.setFeature.mutate({ feature, enabled: on }, { onError: (failure) => setError(platformMessage(failure)) })
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-lg text-on-surface">{clinic.name}</h2>
          <p className="font-body text-body-md text-on-surface-variant">RUC {clinic.ruc ?? '—'}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={onBack}>
          Volver a las clínicas
        </Button>
      </div>

      <section aria-label="Plan" className="flex flex-col gap-gutter-md">
        <h3 className="font-title text-title-md text-on-surface">Plan</h3>
        <ul className="grid grid-cols-1 gap-gutter-md md:grid-cols-3">
          {plans.map((entry) => {
            const isCurrent = entry.key === plan.plan
            return (
              <li key={entry.key} className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-title text-title-md text-on-surface">{entry.label}</span>
                  {isCurrent && <Badge tone="success">Actual</Badge>}
                </div>
                <p className="font-body text-body-md text-on-surface-variant">
                  {entry.limits.max_branches ?? 'Sedes ilimitadas'}
                  {entry.limits.max_branches !== null && ' sede(s)'} ·{' '}
                  {entry.limits.max_users === null ? 'usuarios ilimitados' : `${entry.limits.max_users} usuarios`}
                </p>
                <p className="font-label text-label-md text-on-surface-variant">{entry.features.length} módulos incluidos</p>
                <Button
                  variant={isCurrent ? 'ghost' : 'secondary'}
                  size="sm"
                  disabled={isCurrent || mutations.setPlan.isPending}
                  aria-label={`Cambiar a ${entry.label}`}
                  onClick={() => setTarget(entry.key)}
                >
                  {isCurrent ? 'Plan actual' : 'Cambiar a este plan'}
                </Button>
              </li>
            )
          })}
        </ul>

        {targetPlan && (
          <div role="group" aria-label="Confirmar cambio de plan" className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md">
            <p className="font-body text-body-lg text-on-surface">
              ¿Cambiar <strong>{clinic.name}</strong> al plan <strong>{targetPlan.label}</strong>?
            </p>
            {toReadOnly.length > 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">
                Estos módulos pasarán a solo lectura (sus datos se conservan): {toReadOnly.map(labelOf).join(', ')}.
              </p>
            ) : (
              <p className="font-body text-body-md text-on-surface-variant">No se pierde ningún módulo.</p>
            )}
            <div className="flex justify-between gap-gutter-sm">
              <Button variant="secondary" size="sm" onClick={() => setTarget(null)}>
                Cancelar
              </Button>
              <Button size="sm" onClick={confirmPlan} disabled={mutations.setPlan.isPending}>
                Sí, cambiar de plan
              </Button>
            </div>
          </div>
        )}
      </section>

      <section aria-label="Módulos" className="flex flex-col gap-gutter-sm">
        <h3 className="font-title text-title-md text-on-surface">Módulos</h3>
        <p className="font-body text-body-md text-on-surface-variant">
          Activa o desactiva módulos sueltos. Uno desactivado queda en solo lectura: se puede consultar, no agregar.
        </p>
        <ul className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
          {features.map((feature) => {
            const on = enabled.has(feature.key)
            const state = on ? 'Activo' : readOnly.has(feature.key) ? 'Solo lectura' : 'No contratado'
            return (
              <li
                key={feature.key}
                className="flex items-center justify-between gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm"
              >
                <div className="flex flex-col">
                  <span className="font-body text-body-md text-on-surface">{feature.label}</span>
                  <span className="font-label text-label-md text-on-surface-variant">{state}</span>
                </div>
                <Switch
                  checked={on}
                  aria-label={`${feature.label}: activo`}
                  disabled={mutations.setFeature.isPending}
                  onChange={(next) => toggle(feature.key, next)}
                />
              </li>
            )
          })}
        </ul>
      </section>

      <SupportAccessOpener clinic={clinic} />

      {error && <Alert tone="error">{error}</Alert>}
    </div>
  )
}
