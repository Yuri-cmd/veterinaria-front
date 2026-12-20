import { cn } from '../../lib/cn'
import { Icon, type IconName } from '../atoms/Icon'

export interface StatCardProps {
  title: string
  icon: IconName
  value: string | number
  /** Texto de apoyo a la derecha del valor. */
  note: string
  /** `pill` lo muestra como etiqueta destacada; `plain`, como texto discreto. */
  noteStyle?: 'pill' | 'plain'
  iconTone?: 'primary' | 'tertiary'
}

/** Molécula: indicador numérico del panel (título, ícono, valor grande y nota). */
export function StatCard({ title, icon, value, note, noteStyle = 'plain', iconTone = 'primary' }: StatCardProps) {
  return (
    <article className="flex h-full flex-col justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-sm">
        <h3 className="font-label text-label-lg text-on-surface-variant">{title}</h3>
        <Icon name={icon} className={cn('text-[20px]', iconTone === 'tertiary' ? 'text-tertiary' : 'text-primary')} />
      </div>
      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="font-headline text-headline-lg text-on-surface tabular-nums">{value}</span>
        <span
          className={cn(
            'font-label text-label-md',
            noteStyle === 'pill'
              ? 'rounded-full bg-secondary-container px-gutter-sm py-gutter-xs text-on-secondary-container'
              : 'text-on-surface-variant',
          )}
        >
          {note}
        </span>
      </div>
    </article>
  )
}
