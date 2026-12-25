import type { TextareaHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>

/** Átomo: campo de texto de varias líneas. La etiqueta y el error viven en la molécula FormField. */
export function Textarea({ className, rows = 3, ...props }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      className={cn(
        'w-full resize-y rounded-base border border-outline-variant bg-surface-container-lowest',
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
