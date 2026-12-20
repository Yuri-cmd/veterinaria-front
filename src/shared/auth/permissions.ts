import type { SessionUser } from './api'
import { useSession } from './useSession'

/**
 * El frontend solo refleja los permisos que la API entregó en la sesión (para mostrar u ocultar opciones).
 * La autorización real la valida siempre el backend: ocultar un botón nunca es una medida de seguridad.
 */
export function can(user: Pick<SessionUser, 'permissions'> | null | undefined, permission: string): boolean {
  return user?.permissions?.includes(permission) ?? false
}

/** `true` si el usuario tiene al menos uno de los permisos. Una lista vacía significa "sin requisito". */
export function canAny(user: Pick<SessionUser, 'permissions'> | null | undefined, permissions: readonly string[]): boolean {
  return permissions.length === 0 || permissions.some((permission) => can(user, permission))
}

export function usePermissions() {
  const { data: user } = useSession()

  return {
    user: user ?? null,
    can: (permission: string) => can(user, permission),
    canAny: (permissions: readonly string[]) => canAny(user, permissions),
  }
}
