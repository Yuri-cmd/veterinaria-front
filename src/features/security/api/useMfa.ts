import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../../shared/api'
import { sessionQueryKey } from '../../../shared/auth'

export interface MfaStatus {
  enabled: boolean
  required: boolean
  enabled_at: string | null
  recovery_codes_remaining: number | null
}

export interface MfaSetupData {
  secret: string
  otpauth_uri: string
}

const statusKey = ['mfa', 'status'] as const

export function useMfaStatus() {
  return useQuery({
    queryKey: statusKey,
    queryFn: async ({ signal }) => (await apiFetch<{ data: MfaStatus }>('/auth/mfa', { signal })).data,
    retry: false,
  })
}

/** Cambia el estado de MFA: refresca lo mostrado aquí y la sesión (`mfa` viaja en `/auth/me`). */
function useRefreshAfterChange() {
  const queryClient = useQueryClient()

  return () => {
    void queryClient.invalidateQueries({ queryKey: statusKey })
    void queryClient.invalidateQueries({ queryKey: sessionQueryKey })
  }
}

/** Paso 1 del alta: pide la contraseña y devuelve el secreto (aún sin activar). */
export function useBeginMfaSetup() {
  return useMutation({
    mutationFn: async (password: string) =>
      (await apiFetch<{ data: MfaSetupData }>('/auth/mfa/setup', { method: 'POST', body: { password } })).data,
  })
}

/** Paso 2: confirma con un código del autenticador. Devuelve los códigos de recuperación (se ven una sola vez). */
export function useConfirmMfaSetup() {
  const refresh = useRefreshAfterChange()

  return useMutation({
    mutationFn: async (code: string) =>
      (await apiFetch<{ data: { recovery_codes: string[] } }>('/auth/mfa/confirm', { method: 'POST', body: { code } })).data
        .recovery_codes,
    onSuccess: refresh,
  })
}

export interface PasswordAndCode {
  password: string
  code: string
}

export function useDisableMfa() {
  const refresh = useRefreshAfterChange()

  return useMutation({
    mutationFn: (input: PasswordAndCode) => apiFetch<void>('/auth/mfa/disable', { method: 'POST', body: input }),
    onSuccess: refresh,
  })
}

export function useRegenerateRecoveryCodes() {
  const refresh = useRefreshAfterChange()

  return useMutation({
    mutationFn: async (input: PasswordAndCode) =>
      (await apiFetch<{ data: { recovery_codes: string[] } }>('/auth/mfa/recovery-codes', { method: 'POST', body: input }))
        .data.recovery_codes,
    onSuccess: refresh,
  })
}
