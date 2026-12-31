import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export interface ModalProps {
  /** Nombre accesible de la ventana (p. ej. «Nuevo cliente»). */
  label: string
  /** Se llama con Escape. No se cierra al pulsar fuera, para no perder lo escrito sin querer. */
  onClose: () => void
  /** El contenido trae su propia tarjeta (borde y fondo): la ventana solo la centra sobre un fondo atenuado. */
  children: ReactNode
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [role="combobox"]:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Ventanas abiertas, de abajo hacia arriba: con una sobre otra, Escape solo cierra la de arriba. */
const stack: object[] = []

/**
 * Organismo: ventana modal accesible. Enfoca el primer control al abrir, mantiene el foco dentro con Tab, se cierra con
 * Escape, bloquea el desplazamiento de la página y devuelve el foco a quien la abrió.
 */
export function Modal({ label, onClose, children }: ModalProps) {
  const container = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)

  useEffect(() => {
    closeRef.current = onClose
  })

  // Escape cierra desde cualquier parte, aunque el foco haya quedado en la página.
  useEffect(() => {
    const layer = {}
    stack.push(layer)
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || stack[stack.length - 1] !== layer) return
      event.preventDefault()
      closeRef.current()
    }
    document.addEventListener('keydown', onEscape)
    return () => {
      document.removeEventListener('keydown', onEscape)
      stack.splice(stack.indexOf(layer), 1)
    }
  }, [])

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    container.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()

    return () => {
      document.body.style.overflow = previousOverflow
      opener?.focus()
    }
  }, [])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return

    const items = Array.from(container.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
    const first = items[0]
    const last = items[items.length - 1]
    if (!first || !last) return
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  // Pulsar en el fondo no cierra ni roba el foco: así Tab y Escape siguen funcionando dentro de la ventana.
  const keepFocus = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) event.preventDefault()
  }

  return createPortal(
    <div className="fixed inset-0 z-50 overflow-y-auto bg-inverse-surface/50 p-gutter-md sm:p-gutter-xl" onKeyDown={onKeyDown} onMouseDown={keepFocus}>
      <div ref={container} role="dialog" aria-modal="true" aria-label={label} className="mx-auto w-full max-w-3xl [&>*]:mx-auto">
        {children}
      </div>
    </div>,
    document.body,
  )
}
