import { cn } from '../../lib/cn'

export interface SpinnerProps {
  className?: string
  label?: string
}

/** Átomo: indicador de carga accesible. */
export function Spinner({ className, label = 'Cargando' }: SpinnerProps) {
  return (
    <span role="status" aria-label={label} className="inline-flex">
      <span
        aria-hidden="true"
        className={cn('size-5 animate-spin rounded-full border-2 border-slate-300 border-t-teal-700', className)}
      />
    </span>
  )
}
