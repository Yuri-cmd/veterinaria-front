import { useMutation } from '@tanstack/react-query'
import { apiFetch } from '../../../shared/api'

interface MessageEnvelope {
  message: string
}

/** Pide el enlace de recuperación. La respuesta es la misma exista o no la cuenta (no se puede enumerar). */
export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) => apiFetch<MessageEnvelope>('/auth/forgot-password', { method: 'POST', body: { email } }),
  })
}

export interface ResetPasswordInput {
  token: string
  email: string
  password: string
  password_confirmation: string
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (input: ResetPasswordInput) =>
      apiFetch<MessageEnvelope>('/auth/reset-password', { method: 'POST', body: input }),
  })
}
