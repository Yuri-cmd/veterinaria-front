import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api'

export interface CatalogInfo {
  key: string
  label: string
  parent: string | null
  clinic_editable: boolean
}

export interface CatalogItem {
  code: string
  name: string
  parent_code: string | null
  is_active: boolean
  is_system: boolean
  sort_order: number
  lock_version: number
}

export interface Branch {
  id: string
  name: string
  code: string
  address: string | null
  status: string
}

export interface Area {
  id: string
  name: string
  code: string
  kind: string
  kind_label: string
  is_active: boolean
}

export interface FacilityResource {
  id: string
  area_id: string | null
  name: string
  code: string
  type: string
  type_label: string
  capacity: number
  is_exclusive: boolean
  is_active: boolean
}

export interface StaffCredential {
  id: string
  type: string
  number: string
  expires_at: string | null
  expired: boolean
  valid: boolean
  verified_at: string | null
}

export interface StaffMember {
  id: string
  full_name: string
  document_type: string
  document_number: string
  job_title: string | null
  status: string
  specialties: string[]
  professional_credential_valid: boolean
  credentials: StaffCredential[]
}

const adminKey = ['admin'] as const

export function useCatalogList() {
  return useQuery({
    queryKey: [...adminKey, 'catalogs'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: CatalogInfo[] }>('/catalogs', { signal })).data,
  })
}

/** Un administrador ve también los elementos inactivos, para poder reactivarlos. */
export function useCatalogItems(catalog: string, parent: string, includeInactive: boolean) {
  const query = new URLSearchParams()
  if (parent) query.set('parent', parent)
  if (includeInactive) query.set('include_inactive', '1')
  const suffix = query.size > 0 ? `?${query.toString()}` : ''

  return useQuery({
    queryKey: [...adminKey, 'catalog', catalog, parent, includeInactive],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: CatalogItem[] }>(`/catalogs/${catalog}${suffix}`, { signal })).data,
    enabled: catalog !== '',
  })
}

export interface NewCatalogItem {
  code: string
  name: string
  parent_code?: string
}

/** Todas las operaciones sobre un elemento envían la versión vista: si otra persona lo cambió, la API responde 409. */
export function useCatalogMutations(catalog: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...adminKey, 'catalog', catalog] })

  return {
    create: useMutation({
      mutationFn: (input: NewCatalogItem) => apiFetch(`/catalogs/${catalog}`, { method: 'POST', body: input }),
      onSettled: refresh,
    }),
    rename: useMutation({
      mutationFn: ({ item, name }: { item: CatalogItem; name: string }) =>
        apiFetch(`/catalogs/${catalog}/${item.code}`, { method: 'PUT', body: { name, lock_version: item.lock_version } }),
      onSettled: refresh,
    }),
    toggle: useMutation({
      mutationFn: (item: CatalogItem) =>
        apiFetch(`/catalogs/${catalog}/${item.code}/${item.is_active ? 'deactivate' : 'activate'}`, {
          method: 'POST',
          body: { lock_version: item.lock_version },
        }),
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: (item: CatalogItem) => apiFetch(`/catalogs/${catalog}/${item.code}`, { method: 'DELETE' }),
      onSettled: refresh,
    }),
  }
}

export function useBranches() {
  return useQuery({
    queryKey: [...adminKey, 'branches'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: Branch[] }>('/branches', { signal })).data,
  })
}

export function useBranchAreas(branchId: string) {
  return useQuery({
    queryKey: [...adminKey, 'areas', branchId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: Area[] }>(`/branches/${branchId}/areas`, { signal })).data,
    enabled: branchId !== '',
  })
}

export function useBranchResources(branchId: string) {
  return useQuery({
    queryKey: [...adminKey, 'resources', branchId],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: FacilityResource[] }>(`/branches/${branchId}/resources`, { signal })).data,
    enabled: branchId !== '',
  })
}

export function useStaff() {
  return useQuery({
    queryKey: [...adminKey, 'staff'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: StaffMember[] }>('/staff', { signal })).data,
  })
}
