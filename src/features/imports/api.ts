import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api'

export interface ImportColumn {
  key: string
  required: boolean
  hint: string
}

export interface ImportType {
  type: string
  label: string
  needs_branch: boolean
  columns: ImportColumn[]
}

export interface ImportRow {
  row: number
  status: 'ready' | 'skipped' | 'error'
  message: string | null
  label: string
}

export interface ImportReport {
  rows: ImportRow[]
  ready: number
  skipped: number
  errors: number
}

export interface ImportBatch {
  id: string
  type: string
  type_label: string
  file_name: string
  status: 'imported' | 'partially_reverted' | 'reverted'
  imported: number
  skipped: number
  errors: number
  created_by: string | null
  created_at: string
}

export interface RevertResult {
  removed: number
  kept: { row: number; message: string }[]
}

export function useImportTypes() {
  return useQuery({
    queryKey: ['imports', 'types'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: ImportType[] }>('/imports/types', { signal })).data,
  })
}

export function useImportBatches() {
  return useQuery({
    queryKey: ['imports', 'batches'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: ImportBatch[] }>('/imports', { signal })).data,
  })
}

function upload(type: string, file: File) {
  const form = new FormData()
  form.set('type', type)
  form.set('file', file)
  return form
}

export function useImportMutations() {
  const queryClient = useQueryClient()
  // Importar o deshacer cambia clientes, pacientes, vacunas y agenda: se vuelve a pedir todo lo que esté en caché.
  const onSuccess = () => queryClient.invalidateQueries()

  return {
    preview: useMutation({
      mutationFn: async (input: { type: string; file: File }) =>
        (await apiFetch<{ data: ImportReport }>('/imports/preview', { method: 'POST', body: upload(input.type, input.file) })).data,
    }),
    commit: useMutation({
      mutationFn: async (input: { type: string; file: File }) =>
        (await apiFetch<{ data: { batch: ImportBatch; report: ImportReport } }>('/imports', { method: 'POST', body: upload(input.type, input.file) })).data,
      onSuccess,
    }),
    revert: useMutation({
      mutationFn: async (id: string) => (await apiFetch<{ data: RevertResult }>(`/imports/${id}/revert`, { method: 'POST' })).data,
      onSuccess,
    }),
  }
}
