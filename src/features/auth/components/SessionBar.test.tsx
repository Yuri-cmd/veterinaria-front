import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RequireAuth } from '../../../shared/auth'
import { SessionBar } from './SessionBar'

const user = { id: '01ABC', name: 'Ana', email: 'ana@clinica.test' }

describe('SessionBar', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('al cerrar sesión sale de la ruta privada y vuelve al login', async () => {
    let sessionActive = true
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('csrf-cookie')) {
          return new Response(null, { status: 204 })
        }
        if (url.endsWith('/auth/logout')) {
          sessionActive = false
          return new Response(null, { status: 204 })
        }
        return sessionActive
          ? new Response(JSON.stringify({ data: user }), { status: 200 })
          : new Response(JSON.stringify({ title: 'No autenticado' }), { status: 401 })
      }),
    )

    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/login" element={<p>Pantalla de login</p>} />
            <Route element={<RequireAuth />}>
              <Route
                path="/"
                element={
                  <>
                    <SessionBar />
                    <p>Contenido privado</p>
                  </>
                }
              />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Contenido privado')).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByText('Pantalla de login')).toBeInTheDocument()
    expect(screen.queryByText('Contenido privado')).not.toBeInTheDocument()
  })
})
