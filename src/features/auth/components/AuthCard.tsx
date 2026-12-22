import type { ReactNode } from 'react'
import { Icon, SplitAuthLayout } from '../../../shared/ui'
import { BrandPanel } from './BrandPanel'

export interface AuthCardProps {
  title: string
  description: string
  children: ReactNode
  /** Texto bajo la tarjeta (ayuda o enlace de regreso). */
  footer?: ReactNode
}

/** Plantilla de las pantallas de acceso: panel de marca, tarjeta con título y pie. */
export function AuthCard({ title, description, children, footer }: AuthCardProps) {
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
            <h1 className="font-headline text-headline-lg text-balance text-on-surface">{title}</h1>
            <p className="font-body text-body-md text-pretty text-on-surface-variant">{description}</p>
          </header>
          {children}
        </article>

        {footer ? <div className="text-center font-label text-label-md text-pretty text-on-surface-variant">{footer}</div> : null}
      </div>
    </SplitAuthLayout>
  )
}
