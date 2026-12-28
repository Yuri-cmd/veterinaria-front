import { cn } from '../../lib/cn'

export interface SegmentedOption {
  value: string
  label: string
  /** Opción que no aplica en este caso: se ve apagada y no se puede elegir, para que las demás no cambien de lugar. */
  disabled?: boolean
  /** `neutral` para «ninguno / apagado»: seleccionada no debe verse como algo concedido. `danger` para lo que debe llamar la atención (p. ej. «anormal»). */
  tone?: 'default' | 'neutral' | 'danger'
}

export interface SegmentedControlProps {
  options: readonly SegmentedOption[]
  /** `null` cuando ninguna opción describe el estado actual (p. ej. una combinación personalizada). */
  value: string | null
  onChange: (value: string) => void
  label: string
  disabled?: boolean
}

/** Molécula: elige una opción entre pocas, siempre visibles (grupo de radios con aspecto de botones). */
export function SegmentedControl({ options, value, onChange, label, disabled }: SegmentedControlProps) {
  const move = (index: number, step: number) => {
    for (let offset = 1; offset <= options.length; offset += 1) {
      const next = options[(index + step * offset + options.length * offset) % options.length]
      if (next && !next.disabled) {
        onChange(next.value)
        return
      }
    }
  }

  return (
    <div role="radiogroup" aria-label={label} className="inline-flex self-start overflow-hidden rounded-base border border-outline-variant">
      {options.map((option, index) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled || option.disabled}
            tabIndex={selected || (value === null && index === 0) ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') move(index, 1)
              if (event.key === 'ArrowLeft') move(index, -1)
            }}
            className={cn(
              'min-h-[36px] border-r border-outline-variant px-gutter-md py-gutter-xs font-label text-label-lg last:border-r-0',
              'transition-colors duration-120 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
              'disabled:cursor-not-allowed disabled:opacity-60',
              selected
                ? option.tone === 'neutral'
                  ? 'bg-inverse-surface text-inverse-on-surface'
                  : option.tone === 'danger'
                    ? 'bg-error text-on-error'
                    : 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
