import type { InputHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export type InputProps = InputHTMLAttributes<HTMLInputElement>

/** Átomo: campo de texto. La etiqueta y el error viven en la molécula FormField. */
export function Input({ className, ...props }: InputProps) {
  return (
    <input
      className={cn(
        'w-full rounded-md border border-slate-300 px-3 py-2 text-sm',
        'focus-visible:outline-2 focus-visible:outline-teal-600',
        'aria-[invalid=true]:border-red-600',
        className,
      )}
      {...props}
    />
  )
}
