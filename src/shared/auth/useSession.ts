import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchSession, postLogout } from './api'

export const sessionQueryKey = ['session'] as const

/** Usuario con sesión activa (`null` si no hay sesión). El servidor es la única fuente de verdad. */
export function useSession() {
  return useQuery({
    queryKey: sessionQueryKey,
    queryFn: ({ signal }) => fetchSession(signal),
    staleTime: 5 * 60_000,
    retry: false,
  })
}

/** Cierra la sesión y descarta todo lo cacheado del usuario anterior. */
export function useLogout() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: postLogout,
    onSuccess: () => {
      queryClient.clear()
      queryClient.setQueryData(sessionQueryKey, null)
    },
  })
}
