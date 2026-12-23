import { useId } from 'react'
import { cn } from '../../lib/cn'

export interface TabItem {
  value: string
  label: string
}

export interface TabsProps {
  items: readonly TabItem[]
  value: string
  onChange: (value: string) => void
  label: string
  /** `underline` para las secciones principales; `pill` para las subsecciones, más ligeras. */
  variant?: 'underline' | 'pill'
}

/** Molécula: pestañas accesibles (rol tablist) con navegación por flechas. El contenido lo pinta quien la usa. */
export function Tabs({ items, value, onChange, label, variant = 'underline' }: TabsProps) {
  const base = useId()
  const move = (index: number, step: number) => {
    const next = items[(index + step + items.length) % items.length]
    if (next) {
      onChange(next.value)
      document.getElementById(`${base}-${next.value}`)?.focus()
    }
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn('flex flex-wrap gap-gutter-xs', variant === 'underline' && 'border-b border-outline-variant')}
    >
      {items.map((item, index) => {
        const selected = item.value === value
        return (
          <button
            key={item.value}
            id={`${base}-${item.value}`}
            role="tab"
            type="button"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') move(index, 1)
              if (event.key === 'ArrowLeft') move(index, -1)
            }}
            className={cn(
              'font-label text-label-lg focus-visible:outline-2 focus-visible:outline-primary',
              variant === 'underline'
                ? cn('-mb-px border-b-2 px-gutter-lg py-gutter-sm', selected ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface')
                : cn('rounded-full px-gutter-md py-gutter-xs', selected ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'),
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
