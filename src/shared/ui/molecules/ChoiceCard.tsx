import { useId, type InputHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export interface ChoiceCardProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'title'> {
  title: string
  description?: string
}

/**
 * Molécula: opción en tarjeta (casilla) para elegir entre pocas opciones que merecen una explicación, como un rol.
 * El nombre accesible es solo el título; la descripción se anuncia aparte.
 */
export function ChoiceCard({ title, description, className, ...props }: ChoiceCardProps) {
  const titleId = useId()
  const descriptionId = useId()

  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md select-none',
        'transition-colors duration-120 ease-out hover:bg-surface-container-low',
        'has-[:checked]:border-primary has-[:checked]:bg-secondary-container/30 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60',
        'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
        className,
      )}
    >
      <input
        type="checkbox"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="mt-1 size-4 shrink-0 cursor-pointer accent-primary"
        {...props}
      />
      <span className="flex flex-col gap-gutter-xs">
        <span id={titleId} className="font-title text-title-md text-on-surface">
          {title}
        </span>
        {description && (
          <span id={descriptionId} className="font-body text-body-md text-on-surface-variant">
            {description}
          </span>
        )}
      </span>
    </label>
  )
}
