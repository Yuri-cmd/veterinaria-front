import { cn } from '../../lib/cn'

/** Íconos incluidos en el subconjunto de la fuente (src/assets/fonts). Agregar uno exige regenerar la fuente. */
export type IconName =
  | 'add'
  | 'admin_panel_settings'
  | 'biotech'
  | 'calendar_month'
  | 'calendar_today'
  | 'check'
  | 'check_circle'
  | 'clinical_notes'
  | 'close'
  | 'construction'
  | 'dashboard'
  | 'error'
  | 'expand_more'
  | 'info'
  | 'location_on'
  | 'lock'
  | 'logout'
  | 'mail'
  | 'medication'
  | 'menu'
  | 'notifications'
  | 'person_add'
  | 'pets'
  | 'policy'
  | 'prescriptions'
  | 'schedule'
  | 'science'
  | 'search'
  | 'settings'
  | 'vaccines'
  | 'visibility'
  | 'visibility_off'
  | 'ward'
  | 'warning'

export interface IconProps {
  name: IconName
  className?: string
}

/** Átomo: ícono decorativo (Material Symbols). Siempre oculto a lectores de pantalla: el texto lo da el control. */
export function Icon({ name, className }: IconProps) {
  return (
    <span aria-hidden="true" className={cn('material-symbols-outlined', className)}>
      {name}
    </span>
  )
}
