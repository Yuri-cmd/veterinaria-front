import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeSession } from '../../../test/session'
import { AttachmentsSection } from './AttachmentsSection'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const FILE = { id: 'F1', encounter_id: null, category: 'result', category_label: 'Resultado', name: 'hemograma.pdf', mime: 'application/pdf', size: 2048, note: null, scan_status: 'clean', scan_label: 'Revisado', voided_at: null, void_reason: null, created_at: '2027-01-20T15:00:00Z' }

const uploads: FormData[] = []

function setup(permissions: string[], files: unknown[] = [FILE]) {
  uploads.length = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
      if (url.includes('/documents/attachments') && init?.method === 'POST') {
        uploads.push(init.body as FormData)
        return json({ message: 'no', code: 'validation', errors: { file: ['Ese tipo de archivo no se admite.'] } }, 422)
      }
      if (url.includes('/documents/attachments')) return json({ data: files })
      return json({}, 200)
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AttachmentsSection patientId="P1" />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('AttachmentsSection', () => {
  it('lista los archivos con su enlace de apertura', async () => {
    setup(['clinical.encounter.view'])

    expect(await screen.findByRole('link', { name: 'Abrir hemograma.pdf' })).toHaveAttribute('href', '/api/v1/documents/attachments/F1/download')
    expect(screen.queryByRole('button', { name: '+ Subir archivo' })).not.toBeInTheDocument()
  })

  it('uno en revisión no se puede abrir', async () => {
    setup(['clinical.encounter.view'], [{ ...FILE, scan_status: 'pending', scan_label: 'En revisión' }])

    expect(await screen.findByText('En revisión')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('envía el archivo como formulario y muestra por qué se rechazó', async () => {
    const user = userEvent.setup()
    setup(['clinical.encounter.view', 'clinical.encounter.edit'])

    await user.click(await screen.findByRole('button', { name: '+ Subir archivo' }))
    const dialog = screen.getByRole('dialog')
    await user.upload(within(dialog).getByLabelText(/Archivo \(foto/), new File(['x'], 'r.pdf', { type: 'application/pdf' }))
    await user.click(within(dialog).getByRole('button', { name: 'Subir' }))

    expect(await within(dialog).findByText('Ese tipo de archivo no se admite.')).toBeInTheDocument()
    await waitFor(() => expect(uploads[0]?.get('patient_id')).toBe('P1'))
  })
})
