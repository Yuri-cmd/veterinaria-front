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
      // La sesión se pone en null sobre la misma consulta (las pantallas están suscritas a ella);
      // con queryClient.clear() esa consulta se descartaría y la ruta privada no se enteraría.
      queryClient.setQueryData(sessionQueryKey, null)
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionQueryKey[0] })
    },
  })
}
