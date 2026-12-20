import { ApiError, apiFetch } from '../api'
import type { components } from '../api/schema'
import { clearActiveBranch, reconcileActiveBranch } from '../branch/activeBranch'

export type SessionUser = components['schemas']['AuthUserResource']

interface UserEnvelope {
  data: SessionUser
}

/** Devuelve el usuario con sesión activa, o `null` si no hay sesión (401). */
export async function fetchSession(signal?: AbortSignal): Promise<SessionUser | null> {
  try {
    const response = await apiFetch<UserEnvelope>('/auth/me', { signal })
    reconcileActiveBranch(response.data)
    return response.data
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null
    }
    throw error
  }
}

export async function postLogin(credentials: {
  email: string
  password: string
  remember?: boolean
}): Promise<SessionUser> {
  const response = await apiFetch<UserEnvelope>('/auth/login', { method: 'POST', body: credentials })
  reconcileActiveBranch(response.data)
  return response.data
}

export async function postLogout(): Promise<void> {
  await apiFetch<void>('/auth/logout', { method: 'POST' })
  clearActiveBranch()
}
