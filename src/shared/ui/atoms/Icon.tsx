import { cn } from '../../lib/cn'

/** Íconos incluidos en el subconjunto de la fuente (src/assets/fonts). Agregar uno exige regenerar la fuente. */
export type IconName = 'check_circle' | 'error' | 'info' | 'lock' | 'mail' | 'pets' | 'visibility' | 'visibility_off'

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
