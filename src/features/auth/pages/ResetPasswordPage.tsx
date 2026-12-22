import { Link, useSearchParams } from 'react-router'
import { Alert } from '../../../shared/ui'
import { AuthCard } from '../components/AuthCard'
import { BackToLogin } from '../components/BackToLogin'
import { ResetPasswordForm } from '../components/ResetPasswordForm'

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const email = params.get('email')
  const valid = Boolean(token && email)

  return (
    <AuthCard
      title="Nueva contraseña"
      description="Elige una contraseña nueva. Al guardarla se cerrarán tus otras sesiones abiertas."
      footer={<BackToLogin />}
    >
      {valid ? (
        <ResetPasswordForm token={token as string} email={email as string} />
      ) : (
        <div className="flex flex-col gap-gutter-md">
          <Alert tone="error">El enlace no es válido o está incompleto.</Alert>
          <Link to="/olvide-contrasena" className="font-label text-label-lg text-primary hover:underline">
            Solicitar un enlace nuevo
          </Link>
        </div>
      )}
    </AuthCard>
  )
}
