import { NavLink } from 'react-router'
import { cn } from '../../lib/cn'
import { Icon, type IconName } from '../atoms/Icon'

export interface NavItemProps {
  to: string
  icon: IconName
  label: string
  /** Solo se marca activo con la ruta exacta (p. ej. el inicio "/"). */
  end?: boolean
  onNavigate?: () => void
}

/** Molécula: enlace de la barra lateral (sobre fondo `primary`). El activo se marca con `aria-current`. */
export function NavItem({ to, icon, label, end, onNavigate }: NavItemProps) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-gutter-sm rounded-base px-gutter-md py-gutter-sm transition-colors duration-state-change ease-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-primary',
          isActive
            ? 'bg-surface-container-lowest font-label text-label-lg text-primary'
            : 'font-body text-body-md text-on-primary hover:bg-primary-container',
        )
      }
    >
      <Icon name={icon} className="text-[20px]" />
      <span>{label}</span>
    </NavLink>
  )
}
