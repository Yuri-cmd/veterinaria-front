import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'

export interface UsageLimit {
  used: number | null
  limit: number | null
}

export interface PlatformClinic {
  id: string
  name: string
  ruc: string | null
  status: string
  plan: string
  plan_label: string
  branches: UsageLimit
  users: UsageLimit
  modules_enabled: number
}

export interface PlatformPlanCatalog {
  plans: { key: string; label: string; features: string[]; limits: { max_branches: number | null; max_users: number | null; storage_quota_mb: number | null } }[]
  features: { key: string; label: string }[]
}

export interface PlatformClinicPlan {
  organization_id: string
  plan: string
  limits: { max_branches: number | null; max_users: number | null; storage_quota_mb: number | null }
  enabled: string[]
  read_only: string[]
}

const platformKey = ['platform'] as const

export function usePlatformClinics() {
  return useQuery({
    queryKey: [...platformKey, 'clinics'],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: PlatformClinic[]; meta: { modules_total: number } }>('/platform/organizations', { signal })),
  })
}

export function usePlatformCatalog() {
  return useQuery({
    queryKey: [...platformKey, 'catalog'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: PlatformPlanCatalog }>('/platform/plans', { signal })).data,
    staleTime: Infinity,
  })
}

export function usePlatformClinicPlan(organizationId: string | null) {
  return useQuery({
    queryKey: [...platformKey, 'plan', organizationId],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: PlatformClinicPlan }>(`/platform/organizations/${organizationId}/plan`, { signal })).data,
    enabled: organizationId !== null,
  })
}

export function usePlatformPlanMutations(organizationId: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: platformKey })

  return {
    setPlan: useMutation({
      mutationFn: (plan: string) => apiFetch(`/platform/organizations/${organizationId}/plan`, { method: 'PUT', body: { plan } }),
      onSettled: refresh,
    }),
    setFeature: useMutation({
      mutationFn: ({ feature, enabled }: { feature: string; enabled: boolean }) =>
        apiFetch(`/platform/organizations/${organizationId}/features`, { method: 'PUT', body: { feature, enabled } }),
      onSettled: refresh,
    }),
  }
}

/** Texto para mostrar cuando el servidor rechaza un cambio de plan o de módulo. */
export function platformMessage(error: unknown): string | null {
  if (!error) return null
  return error instanceof ApiError ? error.message : 'No se pudo guardar. Inténtalo de nuevo.'
}

export interface OpenSupportAccessInput {
  organization_id: string
  reason: string
  minutes: number
}

/** Abre un acceso de emergencia de solo lectura a una clínica. La sesión se vuelve a pedir para mostrar el aviso. */
export function useOpenSupportAccess() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: OpenSupportAccessInput) => apiFetch('/platform/support-access', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['session'] }),
  })
}
