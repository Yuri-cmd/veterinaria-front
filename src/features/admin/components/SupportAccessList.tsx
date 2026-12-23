import { useSession } from '../../../shared/auth'
import { Alert, Badge, Button, Spinner } from '../../../shared/ui'
import { useRevokeSupportGrant, useSupportGrants, type SupportGrant } from '../api'
import { dayAndTime } from '../supportTime'

function stateOf(grant: SupportGrant): { label: string; tone: 'warning' | 'neutral' } {
  if (grant.active) return { label: 'Vigente', tone: 'warning' }
  return { label: grant.revoked_at ? 'Revocado' : 'Venció', tone: 'neutral' }
}

/**
 * Quién del soporte de la plataforma entró a esta clínica y por qué (R6). Cada acceso es de solo lectura, tiene
 * vencimiento y queda en la auditoría; la administración puede cortarlo en cualquier momento.
 */
export function SupportAccessList() {
  const timezone = useSession().data?.organization?.timezone
  const grants = useSupportGrants()
  const revoke = useRevokeSupportGrant()

  return (
    <section aria-label="Accesos de soporte" className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <h2 className="font-title text-title-lg text-on-surface">Accesos de soporte</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Si el soporte necesita entrar a tu clínica para ayudarte, queda registrado aquí con su motivo. Solo puede mirar, no cambiar nada, y puedes cortar el acceso cuando quieras.
        </p>
      </div>

      {grants.isPending && <Spinner label="Cargando accesos de soporte" />}
      {grants.isError && <Alert tone="error">No se pudieron cargar los accesos de soporte.</Alert>}
      {revoke.isError && <Alert tone="error">No se pudo revocar el acceso. Inténtalo de nuevo.</Alert>}

      {grants.data && grants.data.length === 0 && (
        <p className="font-body text-body-md text-on-surface-variant">El soporte no ha entrado a tu clínica.</p>
      )}

      {grants.data && grants.data.length > 0 && (
        <ul className="flex flex-col divide-y divide-outline-variant">
          {grants.data.map((grant) => {
            const state = stateOf(grant)
            return (
              <li key={grant.id} className="flex flex-wrap items-start justify-between gap-gutter-md py-gutter-sm first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-col gap-gutter-xs">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-title text-title-md text-on-surface">{grant.support_user ?? 'Soporte de la plataforma'}</span>
                    <Badge tone={state.tone}>{state.label}</Badge>
                  </div>
                  <p className="font-body text-body-md text-on-surface">{grant.reason}</p>
                  <p className="font-label text-label-md text-on-surface-variant">
                    {grant.active ? 'Vence' : 'Hasta'} {dayAndTime(grant.revoked_at ?? grant.expires_at, timezone)}
                  </p>
                </div>
                {grant.active && (
                  <Button variant="danger-ghost" size="sm" disabled={revoke.isPending} aria-label={`Revocar el acceso de ${grant.support_user ?? 'soporte'}`} onClick={() => revoke.mutate(grant)}>
                    Revocar acceso
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
