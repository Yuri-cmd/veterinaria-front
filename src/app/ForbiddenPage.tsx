import { Link } from 'react-router'

/** 403: hay sesión, pero no hay permiso para esa sección. Los permisos los decide siempre el servidor. */
export function ForbiddenPage() {
  return (
    <section className="flex max-w-md flex-col gap-gutter-sm">
      <p className="font-label text-label-lg text-primary">Error 403</p>
      <h1 className="font-headline text-headline-md text-on-surface">No tienes acceso a esta sección</h1>
      <p className="font-body text-body-md text-on-surface-variant">
        Si crees que deberías tenerlo, pide a un administrador que revise tus permisos.
      </p>
      <Link to="/" className="font-label text-label-lg text-primary underline">
        Volver al inicio
      </Link>
    </section>
  )
}
