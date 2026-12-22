import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../../shared/api'
import { sessionQueryKey } from '../../../shared/auth'

export interface PinStatus {
  enabled: boolean
  set_at: string | null
}

const pinKey = ['pin', 'status'] as const

export function usePinStatus() {
  return useQuery({
    queryKey: pinKey,
    queryFn: async ({ signal }) => (await apiFetch<{ data: PinStatus }>('/auth/pin', { signal })).data,
    retry: false,
  })
}

/** El PIN también viaja en `/auth/me` (`security.pin_enabled`): al cambiarlo se refresca la sesión. */
function useRefreshAfterChange() {
  const queryClient = useQueryClient()

  return () => {
    void queryClient.invalidateQueries({ queryKey: pinKey })
    void queryClient.invalidateQueries({ queryKey: sessionQueryKey })
  }
}

export interface SetPinInput {
  password: string
  pin: string
  pin_confirmation: string
}

export function useSetPin() {
  const refresh = useRefreshAfterChange()

  return useMutation({
    mutationFn: (input: SetPinInput) => apiFetch('/auth/pin', { method: 'POST', body: input }),
    onSuccess: refresh,
  })
}

export function useRemovePin() {
  const refresh = useRefreshAfterChange()

  return useMutation({
    mutationFn: (password: string) => apiFetch<void>('/auth/pin/remove', { method: 'POST', body: { password } }),
    onSuccess: refresh,
  })
}
