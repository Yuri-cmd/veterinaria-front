import { Link } from 'react-router'

/** Página 404 de la aplicación. */
export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-display font-normal text-on-surface">Página no encontrada</h1>
      <p className="text-on-surface-variant">La dirección que abriste no existe en el sistema.</p>
      <Link to="/" className="text-sm font-medium text-primary underline">
        Volver al inicio
      </Link>
    </main>
  )
}
