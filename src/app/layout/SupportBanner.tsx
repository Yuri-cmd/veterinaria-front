import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useRevokeSupportGrant, useSupportGrants } from '../../features/admin'
import { apiFetch } from '../../shared/api'
import { sessionQueryKey, usePermissions } from '../../shared/auth'
import { Button, Icon } from '../../shared/ui'

function clock(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: timezone }).format(new Date(iso))
}

function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), everyMs)
    return () => window.clearInterval(id)
  }, [everyMs])
  return now
}

const strip = 'flex flex-wrap items-center justify-between gap-gutter-sm border-b border-tertiary bg-tertiary-container px-gutter-lg py-gutter-sm text-on-tertiary'

/** Soporte con un acceso de emergencia abierto: lo recuerda en todas las pantallas y permite terminarlo. */
function PlatformSupportBanner({ access }: { access: { id: string; organization_name: string; expires_at: string } }) {
  const queryClient = useQueryClient()
  const now = useNow(30_000)
  const left = Math.max(0, Math.ceil((new Date(access.expires_at).getTime() - now) / 60_000))
  const close = useMutation({
    mutationFn: () => apiFetch(`/platform/support-access/${access.id}`, { method: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: sessionQueryKey }),
  })

  // Al vencer, la sesión se vuelve a pedir para que el aviso (y el acceso) desaparezcan solos.
  useEffect(() => {
    if (left === 0) void queryClient.invalidateQueries({ queryKey: sessionQueryKey })
  }, [left, queryClient])

  return (
    <div role="status" aria-label="Acceso de soporte activo" className={strip}>
      <p className="flex items-center gap-gutter-sm font-body text-body-md">
        <Icon name="warning" className="text-[20px]" />
        <span>
          Modo soporte en <strong>{access.organization_name}</strong>: solo lectura, queda auditado. Quedan {left} min (hasta las {clock(access.expires_at, 'America/Lima')}).
        </span>
      </p>
      <Button variant="secondary" size="sm" disabled={close.isPending} onClick={() => close.mutate()}>
        Terminar acceso
      </Button>
    </div>
  )
}

/** Para la administración de la clínica: el soporte de la plataforma tiene un acceso vigente y puede cortarlo. */
function ClinicSupportBanner({ timezone }: { timezone: string }) {
  const grants = useSupportGrants()
  const revoke = useRevokeSupportGrant()
  const active = grants.data?.find((grant) => grant.active)

  if (!active) return null

  return (
    <div role="status" aria-label="Acceso de soporte activo" className={strip}>
      <p className="flex items-center gap-gutter-sm font-body text-body-md">
        <Icon name="warning" className="text-[20px]" />
        <span>
          {active.support_user ?? 'El soporte'} tiene acceso de solo lectura a tu clínica hasta las {clock(active.expires_at, timezone)}. Motivo: {active.reason}
        </span>
      </p>
      <Button variant="secondary" size="sm" disabled={revoke.isPending} onClick={() => revoke.mutate(active)}>
        Revocar acceso
      </Button>
    </div>
  )
}

/** Franja de aviso bajo la barra superior. No ocupa nada si no hay un acceso de soporte vigente. */
export function SupportBanner() {
  const { user, can } = usePermissions()

  if (user?.support_access) return <PlatformSupportBanner access={user.support_access} />
  if (user && !user.is_platform_admin && can('admin.organization.manage')) {
    return <ClinicSupportBanner timezone={user.organization?.timezone ?? 'America/Lima'} />
  }

  return null
}
