import type { InputHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export type InputProps = InputHTMLAttributes<HTMLInputElement>

/** Átomo: campo de texto. La etiqueta y el error viven en la molécula FormField. */
export function Input({ className, ...props }: InputProps) {
  return (
    <input
      className={cn(
        'min-h-[44px] w-full rounded-base border border-outline-variant bg-surface-container-lowest',
        'px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline',
        'transition-colors duration-120 ease-out',
        'focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none',
        'aria-[invalid=true]:border-error aria-[invalid=true]:focus:ring-error',
        className,
      )}
      {...props}
    />
  )
}
