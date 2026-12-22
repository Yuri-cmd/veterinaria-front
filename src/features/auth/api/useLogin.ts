import { useMutation, useQueryClient } from '@tanstack/react-query'
import { postLogin, postMfaChallenge, sessionQueryKey } from '../../../shared/auth'

/** Primer paso. Si la cuenta tiene verificación en dos pasos, la sesión aún no existe: el resultado lo indica. */
export function useLogin() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: postLogin,
    onSuccess: (result) => {
      if (result.status === 'authenticated') {
        queryClient.setQueryData(sessionQueryKey, result.user)
      }
    },
  })
}

/** Segundo paso: con el código correcto queda la sesión iniciada. */
export function useMfaChallenge() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: postMfaChallenge,
    onSuccess: (user) => {
      queryClient.setQueryData(sessionQueryKey, user)
    },
  })
}
