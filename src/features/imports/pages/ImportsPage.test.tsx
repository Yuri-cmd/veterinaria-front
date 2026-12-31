import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeSession } from '../../../test/session'
import { templateCsv } from '../template'
import { ImportsPage } from './ImportsPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const TYPES = [{ type: 'clients', label: 'Clientes', needs_branch: false, columns: [{ key: 'nombre', required: true, hint: 'Nombre.' }, { key: 'correo', required: false, hint: 'Correo.' }] }]
const report = (ready: number) => ({ ready, skipped: 0, errors: 1, rows: [{ row: 3, status: 'error', message: 'Falta «nombre».', label: '123' }] })

function setup(ready: number) {
  const posts: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/auth/me')) return json({ data: makeSession({ permissions: ['imports.data.manage'] }) })
      if (url.includes('/sanctum/')) return json({})
      if (init?.method === 'POST') {
        posts.push(url)
        if (url.endsWith('/preview')) return json({ data: report(ready) })
        return json({ data: { batch: { imported: ready, skipped: 0, errors: 1 }, report: report(ready) } }, 201)
      }
      if (url.endsWith('/imports/types')) return json({ data: TYPES })
      return json({ data: [] })
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ImportsPage />
    </QueryClientProvider>,
  )
  return { posts }
}

async function review() {
  const user = userEvent.setup()
  await user.upload(await screen.findByLabelText('Archivo de Excel o CSV'), new File(['nombre'], 'clientes.csv', { type: 'text/csv' }))
  await user.click(screen.getByRole('button', { name: 'Revisar archivo' }))
  return user
}

afterEach(() => vi.unstubAllGlobals())

describe('ImportsPage', () => {
  it('no importa sin revisar antes y muestra las filas con problemas', async () => {
    const { posts } = setup(2)
    await screen.findByRole('button', { name: 'Descargar plantilla' })
    expect(screen.queryByRole('button', { name: /^Importar/ })).not.toBeInTheDocument()

    const user = await review()
    expect(await screen.findByText('Falta «nombre».')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Importar 2 filas' }))
    expect(await screen.findByText(/Importados 2\./)).toBeInTheDocument()
    expect(posts.map((url) => url.split('/api/v1')[1])).toEqual(['/imports/preview', '/imports'])
  })

  it('con ninguna fila válida no deja importar', async () => {
    setup(0)
    await review()
    expect(await screen.findByRole('button', { name: 'Importar 0 filas' })).toBeDisabled()
  })

  it('la plantilla trae solo la cabecera, con BOM y punto y coma', () => {
    expect(templateCsv(TYPES[0]!)).toBe('\uFEFFnombre;correo\r\n')
  })
})
