import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useSession } from '../../shared/auth'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

/** Plantilla de la aplicación con sesión: barra lateral, barra superior y el contenido de cada ruta. */
export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { data: user } = useSession()
  const { pathname } = useLocation()

  useEffect(() => {
    if (!menuOpen) {
      return
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', closeOnEscape)

    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [menuOpen])

  // Si el rol exige verificación en dos pasos y aún no está activa, el servidor solo deja usar /auth/*: se lleva a la
  // pantalla donde se activa en lugar de mostrar pantallas que fallarían.
  if (user?.mfa.enrollment_required && pathname !== '/seguridad') {
    return <Navigate to="/seguridad" replace />
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-gutter-md focus:top-gutter-md focus:z-50 focus:rounded-base focus:bg-surface-container-lowest focus:px-gutter-md focus:py-gutter-sm focus:text-primary"
      >
        Saltar al contenido
      </a>

      {menuOpen && (
        <div aria-hidden="true" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-30 bg-inverse-surface/50 lg:hidden" />
      )}

      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)} />
        <main id="contenido" className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-gutter-lg p-gutter-lg lg:p-gutter-xl">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
