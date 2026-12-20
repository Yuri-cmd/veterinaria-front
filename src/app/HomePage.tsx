import { SessionBar } from '../features/auth'
import { HealthStatus } from '../features/system-health'

/** Página de inicio provisional mientras no existen las pantallas de negocio (H02+). */
export function HomePage() {
  return (
    <>
      <SessionBar />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 p-6">
        <p className="text-sm font-medium text-primary">VMS · Sistema Integral de Gestión Veterinaria</p>
        <h1 className="text-3xl font-display font-normal text-on-surface">Base del sistema en construcción</h1>
        <p className="text-on-surface-variant">
          Hito H00 en curso: arquitectura, diseño atómico, herramientas de calidad y acceso con sesión ya están
          listos. Las pantallas de agenda y pacientes llegan en los siguientes hitos.
        </p>
        <ul className="list-disc pl-6 text-sm text-on-surface-variant">
          <li>Capas: app → features → entities → shared (con reglas de lint)</li>
          <li>Componentes base: Button, Input, Badge, Spinner, FormField, QuantityInput</li>
          <li>Acceso: inicio de sesión con cookie segura y bloqueo progresivo</li>
        </ul>
        <HealthStatus />
      </main>
    </>
  )
}
