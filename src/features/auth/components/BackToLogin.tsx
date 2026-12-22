import { Link } from 'react-router'

/** Enlace de regreso al inicio de sesión. */
export function BackToLogin() {
  return (
    <Link to="/login" className="rounded-sm font-label text-label-lg text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">
      Volver a iniciar sesión
    </Link>
  )
}
