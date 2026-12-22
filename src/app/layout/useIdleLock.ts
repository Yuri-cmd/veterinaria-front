import { useEffect, useRef } from 'react'

const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'] as const
const CHECK_EVERY_MS = 5_000

export interface IdleLockOptions {
  /** Minutos sin actividad antes de bloquear. 0 o `enabled: false` lo desactiva. */
  minutes: number
  enabled: boolean
  onIdle: () => void
  /** Se llama (como mucho una vez cada tercio del plazo) cuando hay actividad, para que el servidor la cuente. */
  onActive: () => void
}

/**
 * Bloqueo por inactividad en el navegador: la pantalla se cubre en cuanto se cumple el plazo, sin esperar a la
 * siguiente petición. El servidor aplica el mismo plazo por su cuenta, así que esto es comodidad, no seguridad.
 */
export function useIdleLock({ minutes, enabled, onIdle, onActive }: IdleLockOptions): void {
  const callbacks = useRef({ onIdle, onActive })
  useEffect(() => {
    callbacks.current = { onIdle, onActive }
  })

  useEffect(() => {
    if (!enabled || minutes <= 0) {
      return
    }
    const limit = minutes * 60_000
    let lastActivity = Date.now()
    let lastReported = lastActivity

    const markActivity = () => {
      const now = Date.now()
      lastActivity = now
      if (now - lastReported >= limit / 3) {
        lastReported = now
        callbacks.current.onActive()
      }
    }
    const check = window.setInterval(() => {
      if (Date.now() - lastActivity >= limit) {
        window.clearInterval(check)
        callbacks.current.onIdle()
      }
    }, CHECK_EVERY_MS)

    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, markActivity, { passive: true }))

    return () => {
      window.clearInterval(check)
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, markActivity))
    }
  }, [enabled, minutes])
}
