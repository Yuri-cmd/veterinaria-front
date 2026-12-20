import { useLogout, useSession } from '../../../shared/auth'
import { Button } from '../../../shared/ui'

/** Sesión siempre visible en la cabecera (R13): quién está conectado y cómo salir. */
export function SessionBar() {
  const { data: user } = useSession()
  const logout = useLogout()

  if (!user) {
    return null
  }

  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3">
      <p className="text-sm text-slate-700">
        Sesión de <strong className="font-semibold text-slate-900">{user.name}</strong>
      </p>
      <Button variant="secondary" onClick={() => logout.mutate()} disabled={logout.isPending}>
        Cerrar sesión
      </Button>
    </div>
  )
}
