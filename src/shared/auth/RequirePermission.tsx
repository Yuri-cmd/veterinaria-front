import { Navigate, Outlet } from 'react-router'
import { usePermissions } from './permissions'

interface RequirePermissionProps {
  /** Basta con uno de estos permisos para entrar a la ruta. */
  anyOf: readonly string[]
}

/** Ruta que exige permiso: sin él lleva a la página 403. Se usa dentro de una ruta ya protegida con RequireAuth. */
export function RequirePermission({ anyOf }: RequirePermissionProps) {
  const { canAny } = usePermissions()

  return canAny(anyOf) ? <Outlet /> : <Navigate to="/403" replace />
}
