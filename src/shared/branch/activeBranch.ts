/**
 * Sede activa del usuario. Se guarda en memoria (para que el cliente HTTP la envíe en `X-Branch-Id`) y se recuerda
 * en este navegador por usuario. Siempre se valida contra las sedes que el servidor entregó en la sesión: una sede
 * recordada que ya no está permitida se descarta, nunca se envía.
 */
export interface BranchSummary {
  id: string
  name: string
  code: string
}

interface BranchSession {
  id: string
  branches: readonly BranchSummary[]
  active_branch_id: string | null
}

const STORAGE_KEY = 'vms.activeBranch'

let activeBranchId: string | null = null
const listeners = new Set<() => void>()

export function getActiveBranchId(): string | null {
  return activeBranchId
}

export function subscribeActiveBranch(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setActiveBranchId(id: string | null): void {
  if (id === activeBranchId) {
    return
  }
  activeBranchId = id
  listeners.forEach((listener) => listener())
}

function recall(userId: string): string | null {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as { userId?: string; branchId?: string } | null
    return stored?.userId === userId && typeof stored.branchId === 'string' ? stored.branchId : null
  } catch {
    return null
  }
}

function remember(userId: string, branchId: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ userId, branchId }))
  } catch {
    // Sin almacenamiento disponible (modo privado): la sede solo dura mientras la pestaña esté abierta.
  }
}

/**
 * Decide la sede activa al conocer la sesión: la recordada si sigue permitida, si no la que sugiere el servidor
 * y, como último recurso, la primera. Sin sedes (personal de plataforma) no hay sede activa.
 */
export function reconcileActiveBranch(session: BranchSession): void {
  const allowed = (session.branches ?? []).map((branch) => branch.id)
  const stored = recall(session.id)

  if (stored && allowed.includes(stored)) {
    setActiveBranchId(stored)
  } else if (session.active_branch_id && allowed.includes(session.active_branch_id)) {
    setActiveBranchId(session.active_branch_id)
  } else {
    setActiveBranchId(allowed[0] ?? null)
  }
}

/** El usuario elige otra sede (solo si está entre las permitidas de su sesión). */
export function chooseActiveBranch(session: BranchSession, branchId: string): boolean {
  if (!(session.branches ?? []).some((branch) => branch.id === branchId)) {
    return false
  }

  remember(session.id, branchId)
  setActiveBranchId(branchId)

  return true
}

/** Al cerrar sesión no queda ninguna sede activa en memoria. */
export function clearActiveBranch(): void {
  setActiveBranchId(null)
}
