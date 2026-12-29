import { getActiveBranchId } from '../branch/activeBranch'
import { emitSessionLocked } from './sessionLockSignal'

/** Error de la API en formato RFC 9457 (application/problem+json). */
export class ApiError extends Error {
  readonly status: number
  readonly title: string
  readonly errors: Record<string, string[]>
  /** Código estable del error de negocio (p. ej. `session_locked`), si el servidor lo envía. */
  readonly code?: string
  /** Segundos de espera indicados por el servidor (cabecera Retry-After), si los hay. */
  readonly retryAfter?: number
  /** Campos adicionales del problema (p. ej. `candidates` en `possible_duplicates`). */
  readonly extensions: Record<string, unknown>

  constructor(init: {
    status: number
    title: string
    detail: string
    errors?: Record<string, string[]>
    code?: string
    retryAfter?: number
    extensions?: Record<string, unknown>
  }) {
    super(init.detail)
    this.name = 'ApiError'
    this.status = init.status
    this.title = init.title
    this.errors = init.errors ?? {}
    this.code = init.code
    this.retryAfter = init.retryAfter
    this.extensions = init.extensions ?? {}
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface ApiRequestOptions {
  method?: Method
  body?: unknown
  signal?: AbortSignal
}

function readCookie(name: string): string | null {
  const match = document.cookie.split('; ').find((entry) => entry.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null
}

async function refreshCsrfCookie(): Promise<void> {
  await fetch('/sanctum/csrf-cookie', { credentials: 'include', headers: { Accept: 'application/json' } })
}

async function toApiError(response: Response): Promise<ApiError> {
  const retryAfter = Number.parseInt(response.headers.get('Retry-After') ?? '', 10)
  let body: { title?: string; detail?: string; errors?: Record<string, string[]>; code?: string } = {}
  try {
    body = (await response.json()) as typeof body
  } catch {
    // Respuesta sin cuerpo JSON (p. ej. error del proxy): se usan textos genéricos.
  }

  return new ApiError({
    status: response.status,
    title: body.title ?? 'Error',
    detail: body.detail ?? 'No se pudo completar la operación.',
    errors: body.errors,
    code: body.code,
    retryAfter: Number.isNaN(retryAfter) ? undefined : retryAfter,
    extensions: body as Record<string, unknown>,
  })
}

/**
 * Cliente HTTP de la API (`/api/v1`) con sesión por cookie (Sanctum SPA).
 * Las operaciones que modifican datos envían el token CSRF; si la sesión de seguridad venció (419)
 * se renueva la cookie y se reintenta una sola vez.
 */
export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}, isRetry = false): Promise<T> {
  const method = options.method ?? 'GET'
  const mutating = method !== 'GET'

  if (mutating && !readCookie('XSRF-TOKEN')) {
    await refreshCsrfCookie()
  }

  const headers: Record<string, string> = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
  // Un formulario con archivos viaja tal cual: el navegador pone el tipo y su separador.
  const isForm = options.body instanceof FormData
  if (options.body !== undefined && !isForm) {
    headers['Content-Type'] = 'application/json'
  }
  // La sede activa viaja en cada petición de datos. No en /auth/*: la sesión debe poder consultarse siempre,
  // incluso si la sede recordada dejó de estar permitida.
  const branchId = getActiveBranchId()
  if (branchId && !path.startsWith('/auth/')) {
    headers['X-Branch-Id'] = branchId
  }
  const csrfToken = readCookie('XSRF-TOKEN')
  if (mutating && csrfToken) {
    headers['X-XSRF-TOKEN'] = csrfToken
  }

  const response = await fetch(`/api/v1${path}`, {
    method,
    headers,
    credentials: 'include',
    body: isForm ? (options.body as FormData) : options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  })

  if (response.status === 419 && mutating && !isRetry) {
    await refreshCsrfCookie()
    return apiFetch<T>(path, options, true)
  }
  if (!response.ok) {
    const error = await toApiError(response)
    // El servidor bloqueó la sesión (inactividad u otro dispositivo): la interfaz muestra la pantalla de bloqueo.
    if (error.status === 423 && error.code === 'session_locked') {
      emitSessionLocked()
    }
    throw error
  }
  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}
