import type { DragEvent } from 'react'

/** Tipo de dato con el que viaja la cita que se arrastra; así otros arrastres (texto, archivos) no activan el día. */
export const APPOINTMENT_DRAG = 'application/x-vms-appointment'

/** Props para que una cita pueda arrastrarse a otro día. Sin permiso o sin poder reprogramarse, no se arrastra. */
export function dragProps(id: string, enabled: boolean) {
  if (!enabled) return {}
  return {
    draggable: true,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      event.dataTransfer.setData(APPOINTMENT_DRAG, id)
      event.dataTransfer.effectAllowed = 'move'
    },
  }
}
