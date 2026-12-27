import { useState, type DragEvent, type ReactNode } from 'react'
import { cn } from '../../../shared/lib/cn'
import { APPOINTMENT_DRAG } from '../drag'

interface DayDropZoneProps {
  day: string
  label: string
  /** Solo recibe citas quien puede reprogramar. */
  enabled: boolean
  onMove: (appointmentId: string, day: string) => void
  className?: string
  children: ReactNode
}

/** Un día del calendario que recibe la cita arrastrada y se resalta mientras se la sostiene encima. */
export function DayDropZone({ day, label, enabled, onMove, className, children }: DayDropZoneProps) {
  const [over, setOver] = useState(false)
  const carrying = (event: DragEvent<HTMLElement>) => enabled && Array.from(event.dataTransfer.types).includes(APPOINTMENT_DRAG)

  return (
    <section
      aria-label={label}
      data-day={day}
      className={cn(className, over && 'ring-2 ring-primary ring-offset-1')}
      onDragOver={(event) => {
        if (!carrying(event)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        setOver(true)
      }}
      onDragLeave={(event) => {
        // Pasar de un hijo a otro dispara «leave»: solo se apaga si el puntero salió del día.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={(event) => {
        if (!carrying(event)) return
        event.preventDefault()
        setOver(false)
        const id = event.dataTransfer.getData(APPOINTMENT_DRAG)
        if (id) onMove(id, day)
      }}
    >
      {children}
    </section>
  )
}
