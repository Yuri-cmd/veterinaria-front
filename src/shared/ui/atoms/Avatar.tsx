import { cn } from '../../lib/cn'
import { initialsOf } from '../../lib/initials'

export interface AvatarProps {
  /** Nombre completo: de él salen las iniciales. */
  name: string
  className?: string
}

/** Átomo: círculo con las iniciales de la persona (no hay fotografías de perfil todavía). */
export function Avatar({ name, className }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-secondary-container font-label text-label-lg text-on-secondary-container',
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  )
}
