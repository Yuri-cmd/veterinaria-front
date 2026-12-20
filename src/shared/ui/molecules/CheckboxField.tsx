import type { InputHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export interface CheckboxFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string
}

/** Molécula: casilla con su texto; hacer clic en el texto también la marca. */
export function CheckboxField({ label, className, ...props }: CheckboxFieldProps) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-gutter-sm select-none">
      <input
        type="checkbox"
        className={cn(
          'size-4 cursor-pointer rounded-sm accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          className,
        )}
        {...props}
      />
      <span className="font-body text-body-md text-on-surface">{label}</span>
    </label>
  )
}
