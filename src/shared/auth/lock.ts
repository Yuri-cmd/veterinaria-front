import { useEffect } from 'react'
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { apiFetch, onSessionLocked } from '../api'
import type { SessionUser } from './api'
import { sessionQueryKey, useSession } from './useSession'

export type UnlockCredential = { pin: string } | { password: string }

export function postLock(): Promise<void> {
  return apiFetch<void>('/auth/lock', { method: 'POST' })
}

export function postUnlock(credential: UnlockCredential): Promise<unknown> {
  return apiFetch('/auth/unlock', { method: 'POST', body: credential })
}

/**
 * Señal de vida: cuenta como actividad en el servidor (a diferencia de `/auth/me`). Se usa cuando la persona trabaja
 * sin hacer peticiones (escribiendo un formulario largo) para que el servidor no la bloquee por inactividad.
 */
export function pingSession(): Promise<unknown> {
  return apiFetch('/auth/pin')
}

/** El estado de bloqueo vive en la misma consulta de la sesión: las pantallas ya están suscritas a ella. */
function setSessionLocked(queryClient: QueryClient, locked: boolean): void {
  queryClient.setQueryData<SessionUser | null>(sessionQueryKey, (user) =>
    user ? { ...user, security: { ...user.security, locked } } : user,
  )
}

/** Escucha el 423 del servidor y pasa la interfaz a "bloqueada". */
export function useLockSignal(): void {
  const queryClient = useQueryClient()

  useEffect(() => onSessionLocked(() => setSessionLocked(queryClient, true)), [queryClient])
}

export function useSessionLock() {
  const queryClient = useQueryClient()
  const { data: user } = useSession()

  const lock = useMutation({
    mutationFn: postLock,
    onSuccess: () => setSessionLocked(queryClient, true),
  })
  const unlock = useMutation({
    mutationFn: postUnlock,
    onSuccess: () => {
      setSessionLocked(queryClient, false)
      // Las consultas que fallaron con 423 mientras estaba bloqueada se piden de nuevo.
      void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== sessionQueryKey[0] })
    },
  })

  return { locked: user?.security.locked ?? false, lock, unlock }
}
