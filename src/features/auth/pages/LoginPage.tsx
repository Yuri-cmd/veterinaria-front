import { Navigate, useSearchParams } from 'react-router'
import { useSession } from '../../../shared/auth'
import { Icon, SplitAuthLayout } from '../../../shared/ui'
import { BrandPanel } from '../components/BrandPanel'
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
    <SplitAuthLayout aside={<BrandPanel />}>
      <div className="flex w-full max-w-md flex-col gap-gutter-lg">
        {/* Marca compacta: el panel lateral solo existe en pantallas grandes. */}
        <div className="flex items-center gap-gutter-sm lg:hidden">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-base bg-primary">
            <Icon name="pets" className="text-[20px] text-on-primary" />
          </div>
          <span className="font-title text-title-md text-on-surface">VMS Veterinaria</span>
        </div>

        <article className="flex flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm sm:p-gutter-xl">
          <header className="flex flex-col gap-gutter-xs">
            <p className="font-label text-label-lg text-primary">VMS · Sistema Integral de Gestión Veterinaria</p>
            <h1 className="font-headline text-headline-lg text-balance text-on-surface">Iniciar sesión</h1>
            <p className="font-body text-body-md text-pretty text-on-surface-variant">
              Ingresa tu correo institucional y contraseña para acceder al panel clínico.
            </p>
          </header>
          <LoginForm />
        </article>

        <p className="text-center font-label text-label-md text-pretty text-on-surface-variant">
          ¿Problemas para acceder? Contacta al administrador de tu clínica veterinaria.
        </p>
      </div>
    </SplitAuthLayout>
  )
}
