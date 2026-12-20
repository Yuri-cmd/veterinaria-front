import { roleName } from '../../shared/auth'

/** Texto para mostrar bajo el nombre del usuario: su primer rol, o "Plataforma" si no pertenece a una clínica. */
export function roleLabel(roles: readonly string[], isPlatformAdmin: boolean): string {
  if (isPlatformAdmin) {
    return 'Plataforma'
  }

  const first = roles[0]

  return first ? roleName(first) : 'Sin rol asignado'
}
