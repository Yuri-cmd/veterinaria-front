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
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-surface-container-lowest p-8 shadow-sm">
        <header className="mb-6 flex flex-col gap-1">
          <p className="text-sm font-semibold tracking-wide text-primary">VMS Veterinaria</p>
          <h1 className="font-display text-3xl font-normal text-on-surface">Iniciar sesión</h1>
          <p className="text-sm text-on-surface-variant">Sistema Integral de Gestión Veterinaria</p>
        </header>
        <LoginForm />
      </div>
    </main>
  )
}
