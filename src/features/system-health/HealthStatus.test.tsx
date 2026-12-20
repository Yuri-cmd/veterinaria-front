import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HealthStatus } from './HealthStatus'

function renderWithClient() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <HealthStatus />
    </QueryClientProvider>,
  )
}

function mockHealth(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status, json: async () => body }))
}

describe('HealthStatus', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('muestra el backend operativo cuando todo responde ok', async () => {
    mockHealth(200, {
      status: 'ok',
      checks: { database: { status: 'ok' }, cache: { status: 'ok' }, storage: { status: 'ok' } },
    })
    renderWithClient()
    expect(await screen.findByText('Backend operativo')).toBeInTheDocument()
  })

  it('muestra degradado y la dependencia que falla cuando el backend responde 503', async () => {
    mockHealth(503, {
      status: 'degraded',
      checks: { database: { status: 'fail' }, cache: { status: 'ok' }, storage: { status: 'ok' } },
    })
    renderWithClient()
    expect(await screen.findByText('Backend degradado')).toBeInTheDocument()
    expect(screen.getByText('falla')).toBeInTheDocument()
  })

  it('muestra sin conexión cuando la petición falla', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('red')))
    renderWithClient()
    expect(await screen.findByText('Backend sin conexión')).toBeInTheDocument()
  })
})