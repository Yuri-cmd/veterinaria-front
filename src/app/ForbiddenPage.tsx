import { Link } from 'react-router'

/** 403: hay sesión, pero la API negó el permiso. Los permisos los decide siempre el servidor. */
export function ForbiddenPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 p-6">
      <p className="text-sm font-medium text-teal-700">Error 403</p>
      <h1 className="text-2xl font-semibold text-slate-900">No tienes acceso a esta sección</h1>
      <p className="text-slate-600">Si crees que deberías tenerlo, pide a un administrador que revise tus permisos.</p>
      <Link to="/" className="text-sm font-medium text-teal-700 underline">
        Volver al inicio
      </Link>
    </main>
  )
}
