import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { Icon, type IconName } from '../atoms/Icon'
import { Input, type InputProps } from '../atoms/Input'

export interface IconInputProps extends InputProps {
  /** Ícono a la izquierda del campo. */
  icon: IconName
  /** Control posicionado a la derecha (p. ej. el botón de mostrar contraseña). */
  trailing?: ReactNode
}

/** Molécula: campo de texto con ícono a la izquierda y, opcionalmente, un control a la derecha. */
export function IconInput({ icon, trailing, className, ...props }: IconInputProps) {
  return (
    <div className="relative flex w-full items-center">
      <Icon name={icon} className="pointer-events-none absolute left-3 text-[20px] text-on-surface-variant" />
      <Input className={cn('pl-10', trailing ? 'pr-11' : undefined, className)} {...props} />
      {trailing}
    </div>
  )
}
