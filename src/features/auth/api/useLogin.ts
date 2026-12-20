import { useMutation, useQueryClient } from '@tanstack/react-query'
import { postLogin, sessionQueryKey } from '../../../shared/auth'

export function useLogin() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: postLogin,
    onSuccess: (user) => {
      queryClient.setQueryData(sessionQueryKey, user)
    },
  })
}
