import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'

export interface DocumentSigner {
  client_id: string
  name: string
  relationship: string
}

export interface PatientDocument {
  id: string
  code: string | null
  title: string
  body: string
  status: 'draft' | 'issued' | 'signed' | 'void' | 'superseded'
  status_label: string
  category?: string
  requires_signature: boolean
  content_hash: string | null
  issued_at: string | null
  void_reason: string | null
  created_at: string
  lock_version: number
  signature: { signer_name: string; signer_document: string; relationship: string; signed_at: string; image: string | null } | null
}

export interface PatientDocuments {
  patient: { id: string; name: string | null; code: string | null }
  signers: DocumentSigner[]
  documents: PatientDocument[]
}

export interface TemplateVariant {
  branch_id: string
  version: number
  body: string
}

export interface DocumentTemplate {
  variants?: TemplateVariant[]
  id: string
  name: string
  category: string
  category_label: string
  requires_signature: boolean
  requires_credential: boolean
  is_active: boolean
  version: number
  body: string
}

export interface TemplateInput {
  id?: string
  name: string
  category: string
  body: string
  requires_signature: boolean
  requires_credential: boolean
  is_active: boolean
}

const key = ['documents'] as const

export function documentMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudo completar la operación. Inténtalo de nuevo.'
}

export function usePatientDocuments(patientId: string | null) {
  return useQuery({
    queryKey: [...key, 'records', patientId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: PatientDocuments }>(`/documents/records?patient_id=${encodeURIComponent(patientId ?? '')}`, { signal })).data,
    enabled: patientId !== null,
  })
}

/** La ficha completa de un documento, con la imagen de la firma (el listado no la trae). */
export async function fetchDocument(id: string): Promise<PatientDocument> {
  return (await apiFetch<{ data: PatientDocument }>(`/documents/records/${id}`)).data
}

export function useDocumentTemplates() {
  return useQuery({
    queryKey: [...key, 'templates'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: DocumentTemplate[] }>('/documents/templates', { signal })).data,
  })
}

export function useDocumentMutations() {
  const queryClient = useQueryClient()
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: key })
  const send = async (path: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: unknown) => {
    await apiFetch(path, { method, body })
  }

  return {
    create: useMutation({ mutationFn: (input: { patient_id: string; template_id: string; detail: string }) => send('/documents/records', 'POST', input), onSuccess }),
    update: useMutation({ mutationFn: ({ id, ...body }: { id: string; body: string; lock_version: number }) => send(`/documents/records/${id}`, 'PATCH', body), onSuccess }),
    discard: useMutation({ mutationFn: (id: string) => send(`/documents/records/${id}`, 'DELETE'), onSuccess }),
    issue: useMutation({ mutationFn: (input: { id: string; lock_version: number }) => send(`/documents/records/${input.id}/issue`, 'POST', { lock_version: input.lock_version }), onSuccess }),
    sign: useMutation({ mutationFn: (input: { id: string; client_id: string; image: string }) => send(`/documents/records/${input.id}/sign`, 'POST', { client_id: input.client_id, image: input.image }), onSuccess }),
    voidDocument: useMutation({ mutationFn: (input: { id: string; reason: string }) => send(`/documents/records/${input.id}/void`, 'POST', { reason: input.reason }), onSuccess }),
    replace: useMutation({ mutationFn: (id: string) => send(`/documents/records/${id}/replace`, 'POST'), onSuccess }),
    saveBranchText: useMutation({
      mutationFn: (input: { id: string; branch_id: string; body: string }) => send(`/documents/templates/${input.id}/branches/${input.branch_id}`, 'PUT', { body: input.body }),
      onSuccess,
    }),
    useGeneralText: useMutation({
      mutationFn: (input: { id: string; branch_id: string }) => send(`/documents/templates/${input.id}/branches/${input.branch_id}`, 'DELETE'),
      onSuccess,
    }),
    saveTemplate: useMutation({
      mutationFn: ({ id, ...body }: TemplateInput) => (id ? send(`/documents/templates/${id}`, 'PATCH', body) : send('/documents/templates', 'POST', body)),
      onSuccess,
    }),
  }
}

/** PDF archivado en el servidor; el navegador lo abre con la sesión actual. */
export const pdfUrl = (id: string) => `/api/v1/documents/records/${id}/pdf`
