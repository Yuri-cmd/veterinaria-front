import { AuthCard } from '../components/AuthCard'
import { BackToLogin } from '../components/BackToLogin'
import { ForgotPasswordForm } from '../components/ForgotPasswordForm'

export function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Recuperar contraseña"
      description="Ingresa tu correo y, si la cuenta existe, te enviaremos un enlace para crear una contraseña nueva."
      footer={<BackToLogin />}
    >
      <ForgotPasswordForm />
    </AuthCard>
  )
}
