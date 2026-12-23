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
  view_restricted: 'Ver notas restringidas',
  all_access: 'Ver todas las sedes',
}

export function moduleLabel(permission: string): string {
  const key = permission.split('.')[0] ?? permission
  return MODULES[key] ?? key
}

export function actionLabel(permission: string): string {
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
