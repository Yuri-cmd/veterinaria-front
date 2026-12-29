import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeSession } from '../../../test/session'
import { buildDocumentHtml } from '../print'
import { DocumentsPage } from './DocumentsPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const DOCUMENT = {
  id: 'D1', code: 'DOC-2027-000001', title: 'Consentimiento de atención', body: 'Autorizo <b>todo</b>', status: 'issued' as const, status_label: 'Emitido', requires_signature: true,
  content_hash: 'abc123', issued_at: '2027-01-20T15:00:00Z', void_reason: null, created_at: '2027-01-20T15:00:00Z', lock_version: 1, signature: null,
}
const TEMPLATE = { id: 'T1', name: 'Informe clínico', category: 'report', category_label: 'Informe', requires_signature: false, requires_credential: true, is_active: true, version: 2, body: 'Texto' }

const ALL = ['documents.document.create', 'documents.document.sign', 'documents.document.void', 'documents.template.manage']

function setup(path: string, permissions: string[] = ALL) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
      if (url.includes('/documents/records?')) return json({ data: { patient: { id: 'P1', name: 'Max', code: 'PAC-000001' }, signers: [{ client_id: 'C1', name: 'Ana Torres', relationship: 'owner' }], documents: [DOCUMENT] } })
      if (url.includes('/documents/templates')) return json({ data: [TEMPLATE] })
      return json({}, 404)
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <DocumentsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('DocumentsPage', () => {
  it('lista los documentos del paciente y ofrece firmar con quien puede autorizar', async () => {
    const user = userEvent.setup()
    setup('/documentos?paciente=P1')

    const list = await screen.findByRole('list', { name: 'Documentos del paciente' })
    expect(within(list).getByText(/DOC-2027-000001/)).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Firmar' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Ana Torres')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Guardar firma' })).toBeDisabled()
  })

  it('sin permiso de firma ni anulación no los ofrece', async () => {
    setup('/documentos?paciente=P1', ['documents.document.create'])

    await screen.findByRole('list', { name: 'Documentos del paciente' })
    expect(screen.queryByRole('button', { name: 'Firmar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Anular' })).not.toBeInTheDocument()
  })

  it('sin paciente muestra las plantillas de la clínica', async () => {
    setup('/documentos')

    const list = await screen.findByRole('list', { name: 'Plantillas' })
    expect(within(list).getByText(/Informe · versión 2/)).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: '+ Nueva plantilla' })).toBeInTheDocument()
  })

  it('la hoja impresa escapa el texto y marca lo anulado', () => {
    const html = buildDocumentHtml({ ...DOCUMENT, status: 'void' })

    expect(html).toContain('Autorizo &lt;b&gt;todo&lt;/b&gt;')
    expect(html).toContain('ANULADO')
    expect(html).toContain('SHA-256: abc123')
  })
})
