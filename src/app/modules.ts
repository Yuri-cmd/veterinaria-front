import type { IconName } from '../shared/ui'

/**
 * Módulos de la aplicación: una sola fuente para el menú lateral y para las rutas protegidas.
 * `anyOf` son los permisos que dan acceso (basta uno); vacío = cualquier usuario con sesión.
 * El frontend solo refleja los permisos; la API valida cada operación.
 */
export interface AppModule {
  path: string
  label: string
  icon: IconName
  anyOf: readonly string[]
  /** Hito en el que se construye la pantalla (mientras tanto se muestra un aviso). */
  milestone: string
  description: string
  /** `main` va en el menú principal; `footer`, al pie de la barra lateral. */
  placement: 'main' | 'footer'
}

export const APP_MODULES: readonly AppModule[] = [
  {
    path: '/bandeja',
    label: 'Bandeja',
    icon: 'notifications',
    anyOf: ['tasks.inbox.view'],
    milestone: 'H01',
    description: 'Tareas y alertas asignadas a ti o a tu rol.',
    placement: 'main',
  },
  {
    path: '/agenda',
    label: 'Agenda y citas',
    icon: 'calendar_month',
    anyOf: ['scheduling.appointment.view'],
    milestone: 'H02',
    description: 'Calendario por consultorio y profesional, citas, lista de espera y recordatorios.',
    placement: 'main',
  },
  {
    path: '/admision',
    label: 'Admisión',
    icon: 'schedule',
    anyOf: ['admission.admission.view'],
    milestone: 'H02',
    description: 'Llegada del paciente, triaje, prioridad y cola de atención de la sede.',
    placement: 'main',
  },
  {
    path: '/clientes',
    label: 'Clientes',
    icon: 'person_add',
    anyOf: ['clients.client.view'],
    milestone: 'H02',
    description: 'Tutores y empresas: búsqueda, contacto, preferencias y detección de duplicados.',
    placement: 'main',
  },
  {
    path: '/pacientes',
    label: 'Pacientes',
    icon: 'pets',
    anyOf: ['patients.patient.view'],
    milestone: 'H02',
    description: 'Fichas de pacientes y tutores, búsqueda tolerante a tildes y detección de duplicados.',
    placement: 'main',
  },
  {
    path: '/historias',
    label: 'Historias clínicas',
    icon: 'clinical_notes',
    anyOf: ['clinical.encounter.view'],
    milestone: 'H03',
    description: 'Consultas con anamnesis, examen y plan; se guardan solas, y las cerradas solo admiten adendas.',
    placement: 'main',
  },
  {
    path: '/documentos',
    label: 'Documentos',
    icon: 'clinical_notes',
    anyOf: ['documents.document.create'],
    milestone: 'H03',
    description: 'Consentimientos, informes y constancias con plantillas, numeración y firma del tutor.',
    placement: 'main',
  },
  {
    path: '/preventiva',
    label: 'Vacunas',
    icon: 'vaccines',
    anyOf: ['preventive.record.view'],
    milestone: 'H04',
    description: 'Carné de vacunación y desparasitación, refuerzos pendientes y protocolos de la clínica.',
    placement: 'main',
  },
  {
    path: '/seguimientos',
    label: 'Seguimientos',
    icon: 'check_circle',
    anyOf: ['followup.record.view'],
    milestone: 'H04',
    description: 'Controles por hacer, contactos con el tutor y su resultado.',
    placement: 'main',
  },
  {
    path: '/laboratorio',
    label: 'Laboratorio',
    icon: 'biotech',
    anyOf: ['lab.order.request', 'lab.order.process', 'lab.order.validate'],
    milestone: 'H04',
    description: 'Órdenes, muestras, resultados y su validación.',
    placement: 'main',
  },
  {
    path: '/farmacia',
    label: 'Farmacia',
    icon: 'medication',
    anyOf: ['pharmacy.prescription.issue', 'pharmacy.prescription.modify', 'pharmacy.prescription.void'],
    milestone: 'H04',
    description: 'Recetas, dosis con unidades estandarizadas y bloqueo por alergias.',
    placement: 'main',
  },
  {
    path: '/auditoria',
    label: 'Auditoría',
    icon: 'policy',
    anyOf: ['audit.log.view'],
    milestone: 'H01',
    description: 'Bitácora inmutable y eventos de seguridad con filtros.',
    placement: 'main',
  },
  {
    path: '/privacidad',
    label: 'Datos personales',
    icon: 'lock',
    anyOf: ['privacy.request.view'],
    milestone: 'H02',
    description: 'Solicitudes de los clientes sobre sus datos personales (ver, corregir, eliminar u oponerse) y su plazo.',
    placement: 'main',
  },
  {
    path: '/administracion',
    label: 'Administración',
    icon: 'admin_panel_settings',
    anyOf: ['admin.organization.view', 'admin.branches.view', 'staff.staff.view', 'admin.catalogs.manage', 'admin.users.manage', 'admin.roles.manage', 'scheduling.service.manage', 'pharmacy.medication.manage', 'clinical.diagnosis.manage', 'clinical.form.manage'],
    milestone: 'H01',
    description: 'Catálogos, sedes, áreas y personal de la clínica.',
    placement: 'main',
  },
  {
    path: '/plataforma',
    label: 'Clínicas',
    icon: 'admin_panel_settings',
    anyOf: ['platform.plans.manage'],
    milestone: 'H01',
    description: 'Planes y módulos contratados por cada clínica.',
    placement: 'main',
  },
  {
    path: '/importar',
    label: 'Importar datos',
    icon: 'add',
    anyOf: ['imports.data.manage'],
    milestone: 'H04',
    description: 'Trae clientes, pacientes, vacunas y citas desde Excel, con revisión previa y opción de deshacer.',
    placement: 'footer',
  },
  {
    path: '/configuracion',
    label: 'Configuración',
    icon: 'settings',
    anyOf: ['admin.organization.manage'],
    milestone: 'H01',
    description: 'Parámetros de la organización: horarios, feriados y preferencias.',
    placement: 'footer',
  },
]
