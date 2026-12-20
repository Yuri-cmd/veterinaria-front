import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { Icon, type IconName } from '../atoms/Icon'

export type AlertTone = 'info' | 'error'

const tones: Record<AlertTone, { box: string; icon: IconName; role: 'status' | 'alert' }> = {
  info: { box: 'bg-secondary-container text-on-secondary-container', icon: 'info', role: 'status' },
  error: { box: 'bg-error-container text-on-error-container', icon: 'error', role: 'alert' },
}

export interface AlertProps {
  tone: AlertTone
  children: ReactNode
}

/** Molécula: aviso con ícono. El error se anuncia de inmediato (role=alert); el informativo, sin interrumpir. */
export function Alert({ tone, children }: AlertProps) {
  const { box, icon, role } = tones[tone]

  return (
    <div role={role} className={cn('flex items-center gap-gutter-sm rounded-base p-gutter-md', box)}>
      <Icon name={icon} className="shrink-0 text-[20px]" />
      <span className="font-body text-body-md">{children}</span>
    </div>
  )
}
