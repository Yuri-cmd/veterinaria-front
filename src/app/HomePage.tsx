import { HealthStatus } from '../features/system-health'

/** Página de inicio provisional mientras no existen las pantallas de negocio (H02+). */
export function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 p-6">
      <p className="text-sm font-medium text-teal-700">VMS · Sistema Integral de Gestión Veterinaria</p>
      <h1 className="text-3xl font-semibold text-slate-900">Base del sistema en construcción</h1>
      <p className="text-slate-600">
        Hito H00 en curso: arquitectura, diseño atómico y herramientas de calidad ya están listos.
        Las pantallas de acceso, agenda y pacientes llegan en los siguientes hitos.
      </p>
      <ul className="list-disc pl-6 text-sm text-slate-700">
        <li>Capas: app → features → entities → shared (con reglas de lint)</li>
        <li>Componentes base: Button, Input, Badge, Spinner, FormField, QuantityInput</li>
      </ul>
      <HealthStatus />
    </main>
  )
}
