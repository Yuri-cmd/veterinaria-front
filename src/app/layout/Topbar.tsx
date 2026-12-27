import { useNavigate } from 'react-router'
import { InboxBell } from '../../features/inbox'
import { GlobalSearch } from '../../features/search'
import { usePermissions } from '../../shared/auth'
import { Avatar, Icon } from '../../shared/ui'
import { roleLabel } from './roleLabels'

interface TopbarProps {
  onOpenMenu: () => void
  menuOpen: boolean
  onLock: () => void
}

/**
 * Organismo: barra superior. El buscador global encuentra clientes y pacientes y lleva a su ficha; la campana abre el
 * resumen de la bandeja de trabajo; «Nueva cita» lleva a la agenda y abre el formulario.
 */
export function Topbar({ onOpenMenu, menuOpen, onLock }: TopbarProps) {
  const { user, can } = usePermissions()
  const navigate = useNavigate()

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-gutter-md border-b border-outline-variant bg-surface-container-lowest px-gutter-lg py-gutter-md">
      <div className="flex min-w-0 flex-1 items-center gap-gutter-md">
        <button
          type="button"
          aria-label="Abrir menú de navegación"
          aria-expanded={menuOpen}
          aria-controls="barra-lateral"
          onClick={onOpenMenu}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-base text-on-surface-variant hover:bg-surface-container lg:hidden"
        >
          <Icon name="menu" className="text-[22px]" />
        </button>

        <GlobalSearch />
      </div>

      <div className="flex shrink-0 items-center gap-gutter-sm sm:gap-gutter-md">
        {can('tasks.inbox.view') && <InboxBell />}

        <button
          type="button"
          aria-label="Bloquear pantalla"
          title="Bloquear pantalla"
          onClick={onLock}
          className="inline-flex size-10 items-center justify-center rounded-base text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
        >
          <Icon name="lock" className="text-[22px]" />
        </button>

        {can('scheduling.appointment.manage') && (
          <button
            type="button"
            onClick={() => navigate('/agenda?nueva=1')}
            className="hidden min-h-[40px] items-center justify-center gap-gutter-xs rounded-base bg-primary px-gutter-md py-gutter-sm font-label text-label-lg text-on-primary hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:inline-flex"
          >
            <Icon name="add" className="text-[18px]" />
            Nueva cita
          </button>
        )}

        {user && (
          <div className="flex items-center gap-gutter-sm border-l border-outline-variant pl-gutter-sm">
            <Avatar name={user.name} />
            <div className="hidden flex-col md:flex">
              <span className="font-label text-label-lg text-on-surface">{user.name}</span>
              <span className="font-label text-label-md text-on-surface-variant">{roleLabel(user.roles, user.is_platform_admin)}</span>
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
