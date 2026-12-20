import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '../../lib/cn'
import { Icon, type IconName } from '../atoms/Icon'

export interface SelectOption {
  value: string
  label: string
}

export interface SelectProps {
  options: readonly SelectOption[]
  value: string
  onChange: (value: string) => void
  /** Texto cuando ningún valor coincide con las opciones (p. ej. valor vacío sin opción "Todos"). */
  placeholder?: string
  /** `default` para formularios; `on-primary` para la barra lateral (fondo verde de marca). */
  tone?: 'default' | 'on-primary'
  icon?: IconName
  id?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  disabled?: boolean
  className?: string
}

const triggerTones = {
  default:
    'min-h-[44px] border-outline-variant bg-surface-container-lowest text-on-surface hover:border-outline focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary',
  'on-primary':
    'min-h-[40px] border-primary-container bg-primary-container text-on-primary hover:bg-primary-container/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-primary',
} as const

/**
 * Molécula: lista desplegable propia (patrón "select-only combobox" de WAI-ARIA).
 * Reemplaza al `<select>` nativo, cuyo desplegable no se puede estilizar. Teclado: flechas, Inicio/Fin, Enter/Espacio
 * para elegir, Esc para cerrar y letras para saltar a una opción.
 */
export function Select({
  options,
  value,
  onChange,
  placeholder = 'Seleccionar',
  tone = 'default',
  icon,
  id,
  disabled,
  className,
  ...aria
}: SelectProps) {
  const generatedId = useId()
  const triggerId = id ?? generatedId
  const listId = `${triggerId}-list`
  const rootRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const typed = useRef({ text: '', at: 0 })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  const selectedIndex = options.findIndex((option) => option.value === value)
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined
  const optionId = (index: number) => `${triggerId}-opt-${index}`

  useEffect(() => {
    if (!open) return

    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)

    return () => document.removeEventListener('mousedown', closeOnOutsideClick)
  }, [open])

  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active])

  const openList = () => {
    setActive(selectedIndex >= 0 ? selectedIndex : 0)
    setOpen(true)
  }

  const choose = (index: number) => {
    const option = options[index]
    if (option) onChange(option.value)
    setOpen(false)
  }

  const jumpToLetter = (key: string) => {
    const now = Date.now()
    typed.current.text = now - typed.current.at > 600 ? key : typed.current.text + key
    typed.current.at = now
    const text = typed.current.text.toLowerCase()
    const from = typed.current.text.length === 1 ? active + 1 : active
    const ordered = [...options.keys()].map((_, step) => (from + step) % options.length)
    const found = ordered.find((index) => options[index]!.label.toLowerCase().startsWith(text))
    if (found !== undefined) {
      if (!open) setOpen(true)
      setActive(found)
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (options.length === 0) return

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        if (open) setActive((current) => Math.min(current + 1, options.length - 1))
        else openList()
        break
      case 'ArrowUp':
        event.preventDefault()
        if (open) setActive((current) => Math.max(current - 1, 0))
        else openList()
        break
      case 'Home':
        if (open) {
          event.preventDefault()
          setActive(0)
        }
        break
      case 'End':
        if (open) {
          event.preventDefault()
          setActive(options.length - 1)
        }
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        if (open) choose(active)
        else openList()
        break
      case 'Escape':
        if (open) {
          event.preventDefault()
          setOpen(false)
        }
        break
      case 'Tab':
        setOpen(false)
        break
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) jumpToLetter(event.key)
    }
  }

  return (
    <div ref={rootRef} className={cn('relative w-full', className)}>
      <button
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? optionId(active) : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={cn(
          'flex w-full items-center gap-gutter-sm rounded-base border px-gutter-md py-gutter-xs text-left font-body text-body-md',
          'transition-colors duration-120 ease-out focus-visible:outline-none',
          'aria-[invalid=true]:border-error disabled:cursor-not-allowed disabled:opacity-50',
          icon && 'pl-9',
          triggerTones[tone],
        )}
        {...aria}
      >
        <span className={cn('min-w-0 flex-1 truncate', tone === 'on-primary' && 'font-label text-label-lg', !selected && 'text-outline')}>
          {selected?.label ?? placeholder}
        </span>
        <Icon name="expand_more" className={cn('shrink-0 text-[20px] transition-transform duration-120', open && 'rotate-180')} />
      </button>
      {icon ? (
        <Icon
          name={icon}
          className={cn('pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px]', tone === 'on-primary' ? 'text-on-primary-container' : 'text-on-surface-variant')}
        />
      ) : null}

      {open ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={aria['aria-label']}
          className="absolute left-0 right-0 top-full z-50 mt-gutter-xs max-h-64 overflow-auto rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-xs shadow-lg"
        >
          {options.map((option, index) => {
            const isSelected = index === selectedIndex

            return (
              <li
                key={option.value}
                id={optionId(index)}
                role="option"
                aria-selected={isSelected}
                // mousedown no debe quitar el foco al botón: así el teclado sigue funcionando tras elegir con el mouse.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
                onMouseMove={() => setActive(index)}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-gutter-sm rounded-base px-gutter-md py-gutter-sm font-body text-body-md text-on-surface',
                  index === active && 'bg-surface-container',
                  isSelected && 'font-label text-label-lg text-primary',
                )}
              >
                <span className="truncate">{option.label}</span>
                {isSelected ? <Icon name="check" className="shrink-0 text-[18px] text-primary" /> : null}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
