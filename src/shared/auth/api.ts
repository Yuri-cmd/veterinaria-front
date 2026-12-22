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

/** Resultado del primer paso: sesión iniciada, o falta el código de verificación en dos pasos (202). */
export type LoginResult = { status: 'authenticated'; user: SessionUser } | { status: 'mfa_required' }

export async function postLogin(credentials: {
  email: string
  password: string
  remember?: boolean
}): Promise<LoginResult> {
  const response = await apiFetch<UserEnvelope | { mfa_required: true }>('/auth/login', {
    method: 'POST',
    body: credentials,
  })
  if ('mfa_required' in response) {
    return { status: 'mfa_required' }
  }
  reconcileActiveBranch(response.data)
  return { status: 'authenticated', user: response.data }
}

/** Segundo paso del acceso: código del autenticador o de recuperación. Solo sirve tras una contraseña correcta. */
export async function postMfaChallenge(code: string): Promise<SessionUser> {
  const response = await apiFetch<UserEnvelope>('/auth/mfa/challenge', { method: 'POST', body: { code } })
  reconcileActiveBranch(response.data)
  return response.data
}

export async function postLogout(): Promise<void> {
  await apiFetch<void>('/auth/logout', { method: 'POST' })
  clearActiveBranch()
}
