import { usePermissions } from '../../shared/auth'
import { Avatar, Icon } from '../../shared/ui'
import { roleLabel } from './roleLabels'

interface TopbarProps {
  onOpenMenu: () => void
  menuOpen: boolean
  onLock: () => void
}

/**
 * Organismo: barra superior. La búsqueda global y las notificaciones llegan con H02 y con la bandeja de tareas:
 * hasta entonces se muestran desactivadas para no simular una función que no existe.
 */
export function Topbar({ onOpenMenu, menuOpen, onLock }: TopbarProps) {
  const { user, can } = usePermissions()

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

        <div className="relative flex w-full max-w-md items-center">
          <Icon name="search" className="pointer-events-none absolute left-3 text-[20px] text-on-surface-variant" />
          <input
            type="search"
            disabled
            aria-label="Buscar paciente, tutor o historia clínica (disponible desde H02)"
            placeholder="Buscar paciente, tutor o historia..."
            className="min-h-[40px] w-full rounded-base border border-outline-variant bg-surface-container-low py-gutter-xs pl-10 pr-gutter-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant disabled:cursor-not-allowed disabled:opacity-70"
          />
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-gutter-sm sm:gap-gutter-md">
        <button
          type="button"
          disabled
          aria-label="Notificaciones (disponible con la bandeja de tareas)"
          className="inline-flex size-10 items-center justify-center rounded-base text-on-surface-variant disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Icon name="notifications" className="text-[22px]" />
        </button>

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
            disabled
            title="Disponible en el hito H02"
            className="hidden min-h-[40px] items-center justify-center gap-gutter-xs rounded-base bg-primary px-gutter-md py-gutter-sm font-label text-label-lg text-on-primary disabled:cursor-not-allowed disabled:opacity-60 sm:inline-flex"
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
