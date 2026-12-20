import { Icon } from '../shared/ui'
import type { AppModule } from './modules'

/** Aviso de un módulo cuyo permiso ya se aplica pero cuya pantalla se construye en un hito posterior. */
export function ModulePlaceholderPage({ module }: { module: AppModule }) {
  return (
    <section className="flex flex-col gap-gutter-md">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-on-surface">{module.label}</h1>
        <p className="font-body text-body-md text-on-surface-variant">{module.description}</p>
      </header>
      <div className="flex items-start gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
        <Icon name="construction" className="text-[24px] text-tertiary" />
        <div className="flex flex-col gap-gutter-xs">
          <p className="font-title text-title-md text-on-surface">Esta pantalla se construye en el hito {module.milestone}</p>
          <p className="font-body text-body-md text-on-surface-variant">
            Tu usuario ya tiene acceso a este módulo; lo que falta es la pantalla.
          </p>
        </div>
      </div>
    </section>
  )
}
