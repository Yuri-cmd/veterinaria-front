import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../../shared/api'

export interface ActiveSession {
  id: string
  current: boolean
  device: string
  ip: string | null
  started_at: string
  last_seen_at: string
}

const sessionsKey = ['sessions', 'active'] as const

export function useActiveSessions() {
  return useQuery({
    queryKey: sessionsKey,
    queryFn: async ({ signal }) => (await apiFetch<{ data: ActiveSession[] }>('/auth/sessions', { signal })).data,
    retry: false,
  })
}

/** Cierra una sesión de otro dispositivo. Pide la contraseña: un robo de sesión no debe poder cerrar las demás. */
export function useRevokeSession() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      apiFetch<void>(`/auth/sessions/${id}/revoke`, { method: 'POST', body: { password } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sessionsKey }),
  })
}

export function useRevokeOtherSessions() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (password: string) =>
      (await apiFetch<{ data: { revoked: number } }>('/auth/sessions/revoke-others', { method: 'POST', body: { password } })).data
        .revoked,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sessionsKey }),
  })
}
