import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { useSession } from '../../../shared/auth'
import { AuthCard } from '../components/AuthCard'
import { LoginForm } from '../components/LoginForm'
import { MfaChallengeForm } from '../components/MfaChallengeForm'
import { safeRedirect } from '../model/safeRedirect'

export function LoginPage() {
  const [params] = useSearchParams()
  const { data: user } = useSession()
  const [awaitingMfa, setAwaitingMfa] = useState(false)

  // Con sesión activa (o recién iniciada) no se muestra el formulario.
  if (user) {
    return <Navigate to={safeRedirect(params.get('next'))} replace />
  }

  if (awaitingMfa) {
    return (
      <AuthCard
        title="Verificación en dos pasos"
        description="Tu cuenta tiene una capa extra de seguridad. Confirma que eres tú para continuar."
        footer="¿No puedes acceder a tu aplicación? Usa un código de recuperación o contacta al administrador de tu clínica."
      >
        <MfaChallengeForm onCancel={() => setAwaitingMfa(false)} />
      </AuthCard>
    )
  }

  return (
    <AuthCard
      title="Iniciar sesión"
      description="Ingresa tu correo institucional y contraseña para acceder al panel clínico."
      footer="¿Problemas para acceder? Contacta al administrador de tu clínica veterinaria."
    >
      <LoginForm onMfaRequired={() => setAwaitingMfa(true)} />
    </AuthCard>
  )
}
