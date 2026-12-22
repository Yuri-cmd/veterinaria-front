import { useLogout, usePermissions } from '../../shared/auth'
import { useActiveBranch } from '../../shared/branch'
import { BranchSelect, Icon, NavItem } from '../../shared/ui'
import { cn } from '../../shared/lib/cn'
import { APP_MODULES } from '../modules'

interface SidebarProps {
  open: boolean
  onClose: () => void
}

/** Organismo: barra lateral. Muestra solo los módulos a los que el usuario tiene permiso. */
export function Sidebar({ open, onClose }: SidebarProps) {
  const { user, canAny } = usePermissions()
  const { branches, active, select } = useActiveBranch()
  const logout = useLogout()

  const visible = APP_MODULES.filter((module) => canAny(module.anyOf))
  const main = visible.filter((module) => module.placement === 'main')
  const footer = visible.filter((module) => module.placement === 'footer')

  return (
    <aside
      id="barra-lateral"
      aria-label="Navegación principal"
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col justify-between bg-primary p-gutter-lg text-on-primary transition-transform duration-surface-enter ease-surface-enter lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto',
        !open && 'max-lg:invisible max-lg:-translate-x-full',
      )}
    >
      <div className="flex flex-col gap-gutter-xl">
        <div className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-container">
                <Icon name="pets" className="text-[22px] text-on-primary-container" />
              </div>
              <div className="flex flex-col">
                <span className="font-title text-title-md">{user?.organization?.name ?? 'VMS Veterinaria'}</span>
                {branches.length <= 1 && (
                  <span className="font-label text-label-md text-on-primary-container">{active?.name ?? 'Plataforma'}</span>
                )}
              </div>
            </div>
            <button
              type="button"
              aria-label="Cerrar menú"
              onClick={onClose}
              className="inline-flex size-9 items-center justify-center rounded-base text-on-primary hover:bg-primary-container lg:hidden"
            >
              <Icon name="close" className="text-[20px]" />
            </button>
          </div>
          {branches.length > 1 && <BranchSelect branches={branches} activeId={active?.id ?? null} onChange={select} />}
        </div>

        <nav aria-label="Módulos" className="flex flex-col gap-gutter-xs">
          <NavItem to="/" icon="dashboard" label="Inicio" end onNavigate={onClose} />
          {main.map((module) => (
            <NavItem key={module.path} to={module.path} icon={module.icon} label={module.label} onNavigate={onClose} />
          ))}
        </nav>
      </div>

      <div className="flex flex-col gap-gutter-xs border-t border-primary-container pt-gutter-md">
        {footer.map((module) => (
          <NavItem key={module.path} to={module.path} icon={module.icon} label={module.label} onNavigate={onClose} />
        ))}
        <NavItem to="/seguridad" icon="lock" label="Seguridad" onNavigate={onClose} />
        <button
          type="button"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className="flex items-center gap-gutter-sm rounded-base px-gutter-md py-gutter-sm text-left font-body text-body-md text-on-primary-container transition-colors duration-state-change ease-state-change hover:bg-primary-container hover:text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-primary disabled:opacity-50"
        >
          <Icon name="logout" className="text-[20px]" />
          Cerrar sesión
        </button>
      </div>
    </aside>
  )
}
