/** Módulo (primer tramo del código del permiso) en español. Uno desconocido se muestra tal cual. */
const MODULES: Record<string, string> = {
  admin: 'Administración',
  admission: 'Admisión y triaje',
  audit: 'Auditoría',
  catalogs: 'Catálogos',
  clients: 'Clientes',
  clinical: 'Atención clínica',
  documents: 'Documentos',
  hospitalization: 'Hospitalización',
  lab: 'Laboratorio',
  patients: 'Pacientes',
  pharmacy: 'Farmacia y recetas',
  preventive: 'Medicina preventiva',
  followup: 'Seguimientos',
  imports: 'Importación de datos',
  privacy: 'Privacidad de datos',
  records: 'Historias clínicas',
  scheduling: 'Agenda y citas',
  staff: 'Personal',
  surgery: 'Cirugía',
  tasks: 'Bandeja de trabajo',
}

/** Acción (último tramo) en español. */
const ACTIONS: Record<string, string> = {
  view: 'Ver',
  create: 'Crear',
  update: 'Editar',
  edit: 'Editar',
  manage: 'Gestionar',
  perform: 'Realizar',
  close: 'Cerrar',
  validate: 'Validar',
  issue: 'Emitir',
  modify: 'Modificar',
  void: 'Anular',
  administer: 'Administrar',
  request: 'Solicitar',
  process: 'Procesar',
  schedule: 'Programar',
  execute: 'Ejecutar',
  cancel: 'Cancelar',
  admit: 'Admitir',
  monitor: 'Monitorear',
  discharge: 'Dar de alta',
  download: 'Descargar',
  export: 'Exportar',
  sign: 'Firmar',
  verify: 'Verificar',
  merge: 'Fusionar duplicados',
  view_restricted: 'Ver notas restringidas',
  all_access: 'Ver todas las sedes',
  reverse_death: 'Revertir un fallecimiento',
}

/** Permisos cuya acción sola sería ambigua dentro de su módulo (p. ej. dos «Ver» en Pacientes). */
const FULL_LABELS: Record<string, string> = {
  'patients.background.view': 'Ver antecedentes y alergias',
  'patients.background.manage': 'Registrar antecedentes y alergias',
  'patients.background.confirm': 'Confirmar antecedentes y alergias',
  'patients.alert.manage': 'Gestionar alertas del paciente',
  'patients.verification.record': 'Registrar verificaciones de identidad',
  'clinical.diagnosis.validate': 'Confirmar diagnósticos y resolver problemas',
  'clinical.diagnosis.manage': 'Administrar el catálogo de diagnósticos',
  'clinical.form.manage': 'Definir los campos adicionales de la consulta',
  'pharmacy.medication.manage': 'Administrar el catálogo de medicamentos',
  'imports.data.manage': 'Importar datos de otro sistema y deshacerlo',
  'followup.record.view': 'Ver seguimientos',
  'followup.record.manage': 'Programar seguimientos y registrar contactos',
  'preventive.record.view': 'Ver vacunas y refuerzos pendientes',
  'preventive.record.apply': 'Registrar vacunas, desparasitaciones y reacciones',
  'preventive.schedule.manage': 'Confirmar y reprogramar refuerzos',
  'preventive.protocol.manage': 'Definir productos y protocolos preventivos',
  'pharmacy.prescription.issue': 'Crear y emitir recetas',
  'pharmacy.prescription.modify': 'Modificar recetas emitidas',
  'pharmacy.prescription.void': 'Anular recetas',
  'documents.template.manage': 'Editar plantillas de documentos',
  'staff.schedule.manage': 'Gestionar horarios, ausencias y guardias',
}

export function moduleLabel(permission: string): string {
  const key = permission.split('.')[0] ?? permission
  return MODULES[key] ?? key
}

export function actionLabel(permission: string): string {
  const full = FULL_LABELS[permission]
  if (full) return full
  const parts = permission.split('.')
  const action = parts.slice(2).join('.') || (parts[1] ?? permission)
  return ACTIONS[action] ?? action
}

/** Agrupa permisos por módulo, con los módulos y los permisos ordenados. */
export function groupPermissions(permissions: readonly string[]): { module: string; label: string; permissions: string[] }[] {
  const groups = new Map<string, string[]>()
  for (const permission of permissions) {
    const key = permission.split('.')[0] ?? permission
    groups.set(key, [...(groups.get(key) ?? []), permission])
  }
  return [...groups.entries()]
    .map(([module, items]) => ({ module, label: MODULES[module] ?? module, permissions: [...items].sort() }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'))
}

/** Nivel de acceso de un rol a un módulo, para elegirlo de un vistazo sin marcar permiso por permiso. */
export type AccessLevel = 'none' | 'view' | 'all'

const isView = (permission: string) => permission.split('.').at(-1) === 'view'

/** Permisos de solo consulta de un módulo (los que terminan en `.view`). */
export function viewPermissions(permissions: readonly string[]): string[] {
  return permissions.filter(isView)
}

/** Nivel que describe lo marcado en el módulo, o `null` si es una combinación personalizada. */
export function levelOf(modulePermissions: readonly string[], chosen: readonly string[]): AccessLevel | null {
  const marked = modulePermissions.filter((permission) => chosen.includes(permission))
  if (marked.length === 0) return 'none'
  if (marked.length === modulePermissions.length) return 'all'
  const views = viewPermissions(modulePermissions)
  return views.length > 0 && marked.length === views.length && views.every((permission) => marked.includes(permission)) ? 'view' : null
}

/** Marca o desmarca los permisos de un módulo para que queden en el nivel pedido; el resto no cambia. */
export function applyLevel(modulePermissions: readonly string[], chosen: readonly string[], level: AccessLevel): string[] {
  const others = chosen.filter((permission) => !modulePermissions.includes(permission))
  if (level === 'none') return others
  return [...others, ...(level === 'all' ? modulePermissions : viewPermissions(modulePermissions))]
}
