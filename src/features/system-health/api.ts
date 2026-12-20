import type { paths } from '../../shared/api/schema'

export type HealthResponse = paths['/health']['get']['responses'][200]['content']['application/json']

/** El backend responde 200 (todo ok) o 503 (alguna dependencia falla); ambos traen el mismo cuerpo. */
export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await fetch('/api/v1/health', { headers: { Accept: 'application/json' }, signal })
  if (response.status !== 200 && response.status !== 503) {
    throw new Error(`Health devolvió ${response.status}`)
  }
  return (await response.json()) as HealthResponse
}