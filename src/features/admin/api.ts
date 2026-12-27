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
  status: 'active' | 'inactive'
  lock_version: number
}

export interface BranchInput {
  name: string
  code?: string
  address: string | null
  status?: 'active' | 'inactive'
}

export interface Area {
  id: string
  lock_version: number
  name: string
  code: string
  kind: string
  kind_label: string
  is_active: boolean
}

export interface FacilityResource {
  id: string
  lock_version: number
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
  status: 'pending' | 'verified' | 'rejected'
  expires_at: string | null
  expired: boolean
  valid: boolean
  verified_at: string | null
}

export interface StaffMember {
  id: string
  lock_version: number
  full_name: string
  document_type: string
  document_number: string
  job_title: string | null
  hired_at: string | null
  terminated_at: string | null
  status: string
  specialties: string[]
  professional_credential_valid: boolean
  credentials: StaffCredential[]
  /** Usuario de acceso vinculado a la ficha, si lo tiene. */
  user: { id: string; name: string; email: string; status: string } | null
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

/** Alta y edición de sedes. Cambia también el selector de sede y el uso del plan, así que se refrescan. */
export function useBranchMutations() {
  const queryClient = useQueryClient()
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: [...adminKey, 'branches'] })
    void queryClient.invalidateQueries({ queryKey: [...adminKey, 'plan'] })
    void queryClient.invalidateQueries({ queryKey: ['session'] })
  }

  return {
    create: useMutation({
      mutationFn: (input: BranchInput) => apiFetch('/branches', { method: 'POST', body: input }),
      onSettled: refresh,
    }),
    update: useMutation({
      mutationFn: ({ branch, changes }: { branch: Branch; changes: Partial<BranchInput> }) =>
        apiFetch(`/branches/${branch.id}`, { method: 'PUT', body: { ...changes, lock_version: branch.lock_version } }),
      onSettled: refresh,
    }),
  }
}

export interface FacilityTypes {
  area_kinds: { value: string; label: string }[]
  resource_types: { value: string; label: string }[]
}

export function useFacilityTypes() {
  return useQuery({
    queryKey: [...adminKey, 'facility-types'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: FacilityTypes }>('/facility-types', { signal })).data,
    staleTime: Infinity,
  })
}

/** Quien administra ve también lo inactivo, para poder reactivarlo. */
export function useBranchAreas(branchId: string, includeInactive: boolean) {
  return useQuery({
    queryKey: [...adminKey, 'areas', branchId, includeInactive],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: Area[] }>(`/branches/${branchId}/areas${includeInactive ? '?include_inactive=1' : ''}`, { signal })).data,
    enabled: branchId !== '',
  })
}

export function useBranchResources(branchId: string, includeInactive: boolean) {
  return useQuery({
    queryKey: [...adminKey, 'resources', branchId, includeInactive],
    queryFn: async ({ signal }) =>
      (
        await apiFetch<{ data: FacilityResource[] }>(`/branches/${branchId}/resources${includeInactive ? '?include_inactive=1' : ''}`, {
          signal,
        })
      ).data,
    enabled: branchId !== '',
  })
}

export interface AreaInput {
  name: string
  code: string
  kind: string
  is_active?: boolean
}

export interface ResourceInput {
  name: string
  code: string
  type: string
  area_id: string | null
  capacity: number
  is_exclusive: boolean
  is_active?: boolean
}

/** Crear no lleva versión; editar envía la versión vista (si otra persona la cambió, la API responde 409). */
export function useAreaMutations(branchId: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...adminKey, 'areas', branchId] })

  return {
    create: useMutation({
      mutationFn: (input: AreaInput) => apiFetch(`/branches/${branchId}/areas`, { method: 'POST', body: input }),
      onSettled: refresh,
    }),
    update: useMutation({
      mutationFn: ({ area, changes }: { area: Area; changes: Partial<AreaInput> }) =>
        apiFetch(`/areas/${area.id}`, { method: 'PUT', body: { ...changes, lock_version: area.lock_version } }),
      onSettled: refresh,
    }),
  }
}

export function useResourceMutations(branchId: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...adminKey, 'resources', branchId] })

  return {
    create: useMutation({
      mutationFn: (input: ResourceInput) => apiFetch(`/branches/${branchId}/resources`, { method: 'POST', body: input }),
      onSettled: refresh,
    }),
    update: useMutation({
      mutationFn: ({ resource, changes }: { resource: FacilityResource; changes: Partial<ResourceInput> }) =>
        apiFetch(`/resources/${resource.id}`, { method: 'PUT', body: { ...changes, lock_version: resource.lock_version } }),
      onSettled: refresh,
    }),
  }
}

export interface HoursRange {
  weekday: number
  opens_at: string
  closes_at: string
}

export function useBranchHours(branchId: string) {
  return useQuery({
    queryKey: [...adminKey, 'hours', branchId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: HoursRange[] }>(`/branches/${branchId}/hours`, { signal })).data,
    enabled: branchId !== '',
  })
}

/** Reemplaza todo el horario semanal de la sede. */
export function useSetBranchHours(branchId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (ranges: HoursRange[]) => apiFetch(`/branches/${branchId}/hours`, { method: 'PUT', body: { ranges } }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [...adminKey, 'hours', branchId] }),
  })
}

export type StaffStatus = 'active' | 'offboarded'

export function useStaff(status: StaffStatus) {
  return useQuery({
    queryKey: [...adminKey, 'staff', status],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: StaffMember[] }>(`/staff${status === 'offboarded' ? '?status=offboarded' : ''}`, { signal })).data,
  })
}

export interface StaffInput {
  full_name: string
  document_type: string
  document_number: string
  job_title: string | null
  hired_at: string | null
  specialties: string[]
  /** `null` desvincula; sin la clave, la ficha conserva su vínculo. */
  user_id?: string | null
}

export interface LinkableUser {
  id: string
  name: string
  email: string
}

/** Usuarios de acceso activos que aún no tienen ficha de personal. */
export function useLinkableUsers(enabled: boolean) {
  return useQuery({
    queryKey: [...adminKey, 'staff', 'linkable-users'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: LinkableUser[] }>('/staff/linkable-users', { signal })).data,
    enabled,
  })
}

/** Editar y dar de baja envían la versión vista; todo cambio recarga las listas de personal. */
export function useStaffMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...adminKey, 'staff'] })

  return {
    create: useMutation({
      mutationFn: (input: StaffInput) => apiFetch('/staff', { method: 'POST', body: input }),
      onSettled: refresh,
    }),
    update: useMutation({
      mutationFn: ({ member, changes }: { member: StaffMember; changes: StaffInput }) =>
        apiFetch(`/staff/${member.id}`, { method: 'PUT', body: { ...changes, lock_version: member.lock_version } }),
      onSettled: refresh,
    }),
    offboard: useMutation({
      mutationFn: ({ member, note }: { member: StaffMember; note: string }) =>
        apiFetch(`/staff/${member.id}/offboard`, { method: 'POST', body: { note } }),
      onSettled: refresh,
    }),
    addCredential: useMutation({
      mutationFn: ({ member, number, expiresAt }: { member: StaffMember; number: string; expiresAt: string | null }) =>
        apiFetch(`/staff/${member.id}/credentials`, { method: 'POST', body: { number, expires_at: expiresAt } }),
      onSettled: refresh,
    }),
    verifyCredential: useMutation({
      mutationFn: ({ member, credential, decision, note }: { member: StaffMember; credential: StaffCredential; decision: 'verified' | 'rejected'; note: string }) =>
        apiFetch(`/staff/${member.id}/credentials/${credential.id}/verify`, {
          method: 'POST',
          body: { decision, ...(note ? { note } : {}) },
        }),
      onSettled: refresh,
    }),
  }
}

export interface StaffAbsence {
  id: string
  kind: string
  kind_label: string
  starts_on: string
  ends_on: string
  starts_time: string | null
  ends_time: string | null
  note: string | null
  status: 'active' | 'cancelled'
  cancel_reason: string | null
}

export interface StaffOnCall {
  id: string
  branch_id: string
  on_date: string
  starts_time: string
  ends_time: string
  note: string | null
  status: 'active' | 'cancelled'
}

export interface StaffSchedule {
  branches: { branch_id: string; ranges: HoursRange[] }[]
  absences: StaffAbsence[]
  on_call: StaffOnCall[]
}

export interface AbsenceInput {
  kind: string
  starts_on: string
  ends_on: string
  starts_time?: string
  ends_time?: string
  note?: string
}

export interface OnCallInput {
  branch_id: string
  on_date: string
  starts_time: string
  ends_time: string
  note?: string
}

/** Horario semanal por sede, ausencias y guardias de una persona del personal. */
export function useStaffSchedule(staffId: string) {
  return useQuery({
    queryKey: [...adminKey, 'staff-schedule', staffId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: StaffSchedule }>(`/staff/${staffId}/schedule`, { signal })).data,
  })
}

export function useStaffScheduleMutations(staffId: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...adminKey, 'staff-schedule', staffId] })

  return {
    setWeekly: useMutation({
      mutationFn: ({ branchId, ranges }: { branchId: string; ranges: HoursRange[] }) =>
        apiFetch(`/staff/${staffId}/schedule/${branchId}`, { method: 'PUT', body: { ranges } }),
      onSettled: refresh,
    }),
    addAbsence: useMutation({
      mutationFn: (input: AbsenceInput) => apiFetch(`/staff/${staffId}/absences`, { method: 'POST', body: input }),
      onSettled: refresh,
    }),
    cancelAbsence: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
        apiFetch(`/staff/${staffId}/absences/${id}/cancel`, { method: 'POST', body: reason ? { reason } : {} }),
      onSettled: refresh,
    }),
    addOnCall: useMutation({
      mutationFn: (input: OnCallInput) => apiFetch(`/staff/${staffId}/on-call`, { method: 'POST', body: input }),
      onSettled: refresh,
    }),
    cancelOnCall: useMutation({
      mutationFn: (id: string) => apiFetch(`/staff/${staffId}/on-call/${id}/cancel`, { method: 'POST', body: {} }),
      onSettled: refresh,
    }),
  }
}

export interface Holiday {
  id: string | null
  date: string
  name: string
  branch_id: string | null
  national: boolean
}

export function useHolidays(year: number) {
  return useQuery({
    queryKey: [...adminKey, 'holidays', year],
    queryFn: async ({ signal }) => (await apiFetch<{ data: Holiday[] }>(`/holidays?year=${year}`, { signal })).data,
  })
}

export function useHolidayMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...adminKey, 'holidays'] })

  return {
    create: useMutation({
      mutationFn: (input: { date: string; name: string; branch_id: string | null }) => apiFetch('/holidays', { method: 'POST', body: input }),
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: (holiday: Holiday) => apiFetch(`/holidays/${holiday.id}`, { method: 'DELETE' }),
      onSettled: refresh,
    }),
  }
}

export interface AdminUser {
  id: string
  name: string
  email: string
  status: string
  roles: string[]
  branch_ids: string[]
  mfa_enabled: boolean
  is_self: boolean
}

export interface AccessOptions {
  roles: string[]
  branches: { id: string; name: string; code: string }[]
}

export interface RoleInfo {
  name: string
  permissions: string[]
  users_count: number
  locked: boolean
  /** Perfil creado por la clínica (los base los crea el sistema y no se renombran ni se borran). */
  custom: boolean
}

export function useUsers() {
  return useQuery({
    queryKey: [...adminKey, 'users'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: AdminUser[] }>('/users', { signal })).data,
  })
}

export function useAccessOptions() {
  return useQuery({
    queryKey: [...adminKey, 'access-options'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: AccessOptions }>('/users/options', { signal })).data,
  })
}

export interface NewUserInput {
  name: string
  email: string
  roles: string[]
  branch_ids: string[]
}

export interface UserChanges {
  name?: string
  roles?: string[]
  branch_ids?: string[]
}

export function useUserMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...adminKey, 'users'] })

  return {
    create: useMutation({
      mutationFn: (input: NewUserInput) => apiFetch('/users', { method: 'POST', body: input }),
      onSettled: refresh,
    }),
    update: useMutation({
      mutationFn: ({ user, changes }: { user: AdminUser; changes: UserChanges }) =>
        apiFetch(`/users/${user.id}`, { method: 'PUT', body: changes }),
      onSettled: refresh,
    }),
    suspend: useMutation({
      mutationFn: ({ user, note }: { user: AdminUser; note: string }) => apiFetch(`/users/${user.id}/suspend`, { method: 'POST', body: { note } }),
      onSettled: refresh,
    }),
    activate: useMutation({
      mutationFn: (user: AdminUser) => apiFetch(`/users/${user.id}/activate`, { method: 'POST' }),
      onSettled: refresh,
    }),
  }
}

export function useRoles() {
  return useQuery({
    queryKey: [...adminKey, 'roles'],
    queryFn: async ({ signal }) => await apiFetch<{ data: RoleInfo[]; meta: { permissions: string[] } }>('/roles', { signal }),
  })
}

export function useUpdateRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ role, permissions, name }: { role: string; permissions?: string[]; name?: string }) =>
      apiFetch<{ data: RoleInfo }>(`/roles/${encodeURIComponent(role)}`, {
        method: 'PUT',
        body: { ...(permissions ? { permissions } : {}), ...(name ? { name } : {}) },
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [...adminKey, 'roles'] }),
  })
}

/** Crea un perfil propio de la clínica, vacío o partiendo de otro. */
export function useCreateRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: { name: string; copy_from?: string }) => apiFetch<{ data: RoleInfo }>('/roles', { method: 'POST', body: input }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [...adminKey, 'roles'] }),
  })
}

/** Elimina un perfil propio; el servidor lo rechaza si alguien todavía lo tiene. */
export function useDeleteRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (role: string) => apiFetch(`/roles/${encodeURIComponent(role)}`, { method: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [...adminKey, 'roles'] }),
  })
}

export type ModuleStatus = 'active' | 'read_only' | 'none'

export interface UsageLimit {
  used: number | null
  limit: number | null
}

/** Plan de la clínica activa: lo que incluye, cuánto usa y qué módulos tiene. */
export interface ClinicPlan {
  plan: string
  plan_label: string
  limits: { branches: UsageLimit; users: UsageLimit; storage_mb: UsageLimit }
  modules: { key: string; label: string; status: ModuleStatus }[]
}

export function useClinicPlan() {
  return useQuery({
    queryKey: [...adminKey, 'plan'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: ClinicPlan }>('/organization/plan', { signal })).data,
  })
}

/** Tiempo de inactividad antes de bloquear la pantalla (0 = nunca). La sesión se vuelve a pedir para que lo aplique ya. */
export function useIdleLockMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (minutes: number) => apiFetch('/organization/security', { method: 'PUT', body: { idle_lock_minutes: minutes } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['session'] }),
  })
}

export interface SupportGrant {
  id: string
  organization_id: string
  reason: string
  expires_at: string
  revoked_at: string | null
  active: boolean
  support_user: string | null
}

/** Accesos de emergencia del soporte de la plataforma a esta clínica. Solo los ve quien administra la organización. */
export function useSupportGrants(enabled = true) {
  return useQuery({
    queryKey: [...adminKey, 'support-access'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: SupportGrant[] }>('/support-access', { signal })).data,
    enabled,
    refetchInterval: 60_000,
  })
}

export function useRevokeSupportGrant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (grant: SupportGrant) => apiFetch(`/support-access/${grant.id}/revoke`, { method: 'POST' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [...adminKey, 'support-access'] }),
  })
}

export interface AgendaService {
  id: string
  name: string
  duration_minutes: number
  buffer_minutes: number
  resource_type: string | null
  resource_type_label: string | null
  is_active: boolean
  lock_version: number
}

export interface ServiceInput {
  name: string
  duration_minutes: number
  buffer_minutes: number
  resource_type: string | null
  is_active?: boolean
}

/** Servicios agendables de la clínica; quien los administra ve también los desactivados. */
export function useAgendaServices() {
  return useQuery({
    queryKey: [...adminKey, 'agenda-services'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: AgendaService[] }>('/scheduling/services?all=1', { signal })).data,
  })
}

export function useServiceMutations() {
  const queryClient = useQueryClient()
  // La agenda también lee estos servicios (con otra clave): se vuelve a pedir todo lo del módulo.
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: [...adminKey, 'agenda-services'] }), queryClient.invalidateQueries({ queryKey: ['scheduling'] })])

  return {
    create: useMutation({
      mutationFn: (input: ServiceInput) => apiFetch('/scheduling/services', { method: 'POST', body: input }),
      onSettled: refresh,
    }),
    update: useMutation({
      mutationFn: ({ service, changes }: { service: AgendaService; changes: ServiceInput }) =>
        apiFetch(`/scheduling/services/${service.id}`, { method: 'PUT', body: { ...changes, lock_version: service.lock_version } }),
      onSettled: refresh,
    }),
  }
}

export interface ResourceBlock {
  id: string
  resource: { id: string; name: string | null }
  starts_on: string
  starts_time: string
  ends_on: string
  ends_time: string
  reason: string
  status: 'active' | 'cancelled'
  /** Está en curso ahora mismo. */
  is_current: boolean
  lock_version: number
}

export interface ResourceBlockInput {
  resource_id: string
  starts_on: string
  starts_time: string
  ends_on: string
  ends_time: string
  reason: string
}

export interface BlockableResource {
  id: string
  name: string
  type_label: string
}

/** Bloqueos de recursos de la sede activa. Por defecto, los vigentes y los que vienen. */
export function useResourceBlocks(history: boolean) {
  return useQuery({
    queryKey: [...adminKey, 'resource-blocks', history],
    queryFn: async ({ signal }) => (await apiFetch<{ data: ResourceBlock[] }>(`/scheduling/resource-blocks${history ? '?history=1' : ''}`, { signal })).data,
  })
}

/** Recursos activos de la sede activa, para elegir cuál bloquear. */
export function useBlockableResources() {
  return useQuery({
    queryKey: [...adminKey, 'blockable-resources'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: BlockableResource[] }>('/scheduling/resources', { signal })).data,
  })
}

export function useResourceBlockMutations() {
  const queryClient = useQueryClient()
  // La agenda también lee los bloqueos (horas libres y reservas): se vuelve a pedir todo lo del módulo.
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: [...adminKey, 'resource-blocks'] }), queryClient.invalidateQueries({ queryKey: ['scheduling'] })])

  return {
    create: useMutation({
      mutationFn: (input: ResourceBlockInput) => apiFetch('/scheduling/resource-blocks', { method: 'POST', body: input }),
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: (block: ResourceBlock) => apiFetch(`/scheduling/resource-blocks/${block.id}/remove`, { method: 'POST', body: { lock_version: block.lock_version } }),
      onSettled: refresh,
    }),
  }
}
