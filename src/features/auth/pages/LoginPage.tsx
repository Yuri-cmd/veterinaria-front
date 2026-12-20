import { Navigate, useSearchParams } from 'react-router'
import { useSession } from '../../../shared/auth'
import { LoginForm } from '../components/LoginForm'
import { safeRedirect } from '../model/safeRedirect'

export function LoginPage() {
  const [params] = useSearchParams()
  const { data: user } = useSession()

  // Con sesión activa (o recién iniciada) no se muestra el formulario.
  if (user) {
    return <Navigate to={safeRedirect(params.get('next'))} replace />
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-teal-700">VMS · Sistema Integral de Gestión Veterinaria</p>
        <h1 className="text-2xl font-semibold text-slate-900">Iniciar sesión</h1>
      </header>
      <LoginForm />
    </main>
  )
}
