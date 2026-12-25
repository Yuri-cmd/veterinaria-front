import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../api'

export interface CatalogOption {
  code: string
  name: string
}

/** Elementos activos de un catálogo (tipos de documento, especies…). Todo usuario con sesión puede consultarlos. */
export function useCatalog(catalog: string, parent?: string) {
  return useQuery({
    queryKey: ['catalog', catalog, parent ?? ''],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: CatalogOption[] }>(`/catalogs/${catalog}${parent ? `?parent=${encodeURIComponent(parent)}` : ''}`, { signal })).data,
    staleTime: 5 * 60_000,
  })
}

/** Departamentos del Perú (ubigeo INEI). Provincias y distritos llegan con la carga del CSV oficial. */
export function useUbigeoDepartments() {
  return useQuery({
    queryKey: ['ubigeo', 'departments'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: CatalogOption[] }>('/ubigeo', { signal })).data,
    staleTime: Infinity,
  })
}
