import { Link } from 'react-router'

/** 403: hay sesión, pero la API negó el permiso. Los permisos los decide siempre el servidor. */
export function ForbiddenPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 p-6">
      <p className="text-sm font-medium text-primary">Error 403</p>
      <h1 className="text-2xl font-display font-normal text-on-surface">No tienes acceso a esta sección</h1>
      <p className="text-on-surface-variant">Si crees que deberías tenerlo, pide a un administrador que revise tus permisos.</p>
      <Link to="/" className="text-sm font-medium text-primary underline">
        Volver al inicio
      </Link>
    </main>
  )
}
