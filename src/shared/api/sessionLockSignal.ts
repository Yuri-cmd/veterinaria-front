type Listener = () => void

const listeners = new Set<Listener>()

/** Avisa a quien escuche que el servidor respondió 423 `session_locked`. El cliente HTTP no conoce la caché de datos. */
export function emitSessionLocked(): void {
  listeners.forEach((listener) => listener())
}

export function onSessionLocked(listener: Listener): () => void {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}
