import { DashboardPage } from '../features/dashboard'
import { HealthStatus } from '../features/system-health'
import { usePermissions } from '../shared/auth'

/** Inicio: el panel clínico y, para quien administra la organización, el estado del backend. */
export function HomePage() {
  const { can } = usePermissions()

  return (
    <>
      <DashboardPage />
      {can('admin.organization.manage') && <HealthStatus />}
    </>
  )
}
