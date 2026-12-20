import type { InputHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export type InputProps = InputHTMLAttributes<HTMLInputElement>

/** Átomo: campo de texto. La etiqueta y el error viven en la molécula FormField. */
export function Input({ className, ...props }: InputProps) {
  return (
    <input
      className={cn(
        'w-full rounded-lg border border-outline bg-surface-container-lowest px-3 py-2.5 text-sm text-on-surface',
        'placeholder:text-outline',
        'focus-visible:outline-2 focus-visible:outline-primary',
        'aria-[invalid=true]:border-error',
        className,
      )}
      {...props}
    />
  )
}
