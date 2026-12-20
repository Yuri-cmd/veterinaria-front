import type { ReactNode } from 'react'

export interface SplitAuthLayoutProps {
  /** Contenido del panel de marca (solo en pantallas grandes). */
  aside: ReactNode
  /** Contenido principal: el formulario. */
  children: ReactNode
}

/** Plantilla de acceso: panel de marca a la izquierda (5/12) y formulario a la derecha (7/12). En móvil, solo el formulario. */
export function SplitAuthLayout({ aside, children }: SplitAuthLayoutProps) {
  return (
    <main className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
      <section className="hidden flex-col justify-between gap-gutter-xl bg-primary p-gutter-xl text-on-primary lg:col-span-5 lg:flex">
        {aside}
      </section>
      <section className="flex flex-col items-center justify-center bg-surface p-gutter-lg sm:p-gutter-xl lg:col-span-7">
        {children}
      </section>
    </main>
  )
}
