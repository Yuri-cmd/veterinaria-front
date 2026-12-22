import { vi } from 'vitest'

export function respond(status: number, body?: unknown, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers })
}

export type Handler = (init: RequestInit | undefined, url: string) => Response | Promise<Response>

/**
 * Simula la API por ruta (`'POST /auth/login'`). La cookie CSRF siempre responde 204.
 * Devuelve el mock para inspeccionar las llamadas y `bodyOf` para leer el JSON enviado a una ruta.
 */
export function mockRoutes(routes: Record<string, Handler>) {
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url, init) => {
    if (url.includes('csrf-cookie')) {
      return respond(204)
    }
    const key = `${init?.method ?? 'GET'} ${url.replace(/^\/api\/v1/, '')}`
    const handler = routes[key]

    return handler ? handler(init, url) : respond(404, { title: 'No encontrado', detail: `Sin ruta simulada: ${key}` })
  })
  vi.stubGlobal('fetch', fetchMock)

  const bodyOf = (key: string): unknown => {
    const [method, path] = key.split(' ')
    const call = fetchMock.mock.calls.find(([url, init]) => url.endsWith(path) && (init?.method ?? 'GET') === method)

    return call?.[1]?.body ? JSON.parse(String(call[1].body)) : undefined
  }

  return { fetchMock, bodyOf }
}
