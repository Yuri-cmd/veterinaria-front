import { Navigate, Outlet, useLocation } from 'react-router'
import { Button, Spinner } from '../ui'
import { useSession } from './useSession'

/** Ruta protegida: sin sesión lleva al login y, tras entrar, vuelve a la página pedida. */
export function RequireAuth() {
  const { data: user, isPending, isError, refetch } = useSession()
  const location = useLocation()

  if (isPending) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <Spinner label="Verificando tu sesión" />
      </main>
    )
  }

  if (isError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-on-surface-variant">No pudimos verificar tu sesión. Revisa tu conexión e inténtalo de nuevo.</p>
        <Button onClick={() => void refetch()}>Reintentar</Button>
      </main>
    )
  }

  if (!user) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`)
    return <Navigate to={`/login?next=${next}`} replace />
  }

  return <Outlet />
}
