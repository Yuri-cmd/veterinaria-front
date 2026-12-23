import { cn } from '../../lib/cn'
import { Icon } from '../atoms'

export interface StepsProps {
  labels: readonly string[]
  /** Índice (desde 0) del paso actual. */
  current: number
}

/** Molécula: indicador de pasos. Solo muestra dónde está la persona; los botones los pone quien lo usa. */
export function Steps({ labels, current }: StepsProps) {
  return (
    <ol aria-label="Pasos" className="flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-xs">
      {labels.map((label, index) => {
        const done = index < current
        const active = index === current
        return (
          <li key={label} aria-current={active ? 'step' : undefined} className="flex items-center gap-gutter-sm">
            <span
              aria-hidden="true"
              className={cn(
                'flex size-7 items-center justify-center rounded-full font-label text-label-lg',
                done || active ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant',
              )}
            >
              {done ? <Icon name="check" className="text-[18px]" /> : index + 1}
            </span>
            <span className={cn('font-label text-label-lg', active ? 'text-on-surface' : 'text-on-surface-variant')}>
              <span className="sr-only">{done ? 'Completado: ' : active ? 'Paso actual: ' : 'Pendiente: '}</span>
              {label}
            </span>
            {index < labels.length - 1 && <span aria-hidden="true" className="h-px w-6 bg-outline-variant" />}
          </li>
        )
      })}
    </ol>
  )
}
