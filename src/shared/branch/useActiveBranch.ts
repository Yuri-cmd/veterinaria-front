import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import { sessionQueryKey, useSession } from '../auth'
import { chooseActiveBranch, getActiveBranchId, subscribeActiveBranch, type BranchSummary } from './activeBranch'

export interface ActiveBranch {
  branches: readonly BranchSummary[]
  active: BranchSummary | null
  select: (branchId: string) => void
}

/** Sedes del usuario y la sede activa. Al cambiarla se descartan los datos cacheados de la sede anterior. */
export function useActiveBranch(): ActiveBranch {
  const { data: session } = useSession()
  const queryClient = useQueryClient()
  const activeId = useSyncExternalStore(subscribeActiveBranch, getActiveBranchId, () => null)

  const branches = session?.branches ?? []
  const active = branches.find((branch) => branch.id === activeId) ?? null

  const select = useCallback(
    (branchId: string) => {
      if (!session || branchId === activeId || !chooseActiveBranch(session, branchId)) {
        return
      }
      // Los datos dependen de la sede (cabecera X-Branch-Id): se vuelven a pedir; la sesión no cambia.
      void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== sessionQueryKey[0] })
    },
    [activeId, queryClient, session],
  )

  return { branches, active, select }
}
