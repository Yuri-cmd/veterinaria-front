/** Nombre en español de cada rol del sistema (los códigos viajan en inglés desde la API). */
const ROLE_NAMES: Record<string, string> = {
  clinic_admin: 'Administración de la clínica',
  medical_director: 'Dirección médica',
  veterinarian: 'Medicina veterinaria',
  specialist: 'Especialista',
  nurse_assistant: 'Enfermería y asistencia',
  receptionist: 'Recepción',
  lab_technician: 'Laboratorio',
  imaging_technician: 'Imagenología',
  groomer: 'Estética',
  boarding_keeper: 'Hospedaje',
  customer_service: 'Atención al cliente',
  auditor: 'Auditoría',
}

/** Un rol desconocido se muestra tal cual, para no ocultar información. */
export function roleName(role: string): string {
  return ROLE_NAMES[role] ?? role
}

/** Qué hace cada rol, en una frase, para quien elige uno sin conocer los permisos. */
const ROLE_DESCRIPTIONS: Record<string, string> = {
  clinic_admin: 'Administra la clínica: usuarios, sedes, listas y configuración.',
  medical_director: 'Supervisa la atención clínica y verifica las colegiaturas.',
  veterinarian: 'Atiende pacientes: consultas, diagnósticos y recetas.',
  specialist: 'Veterinaria o veterinario con una especialidad.',
  nurse_assistant: 'Apoya la atención: triaje, medicación y hospitalización.',
  receptionist: 'Recibe a los clientes y gestiona citas y registros.',
  lab_technician: 'Procesa y valida los exámenes de laboratorio.',
  imaging_technician: 'Realiza los estudios de imagen.',
  groomer: 'Servicios de estética y baño.',
  boarding_keeper: 'Cuida a los pacientes en hospedaje.',
  customer_service: 'Atiende consultas y reclamos de los clientes.',
  auditor: 'Revisa la bitácora y los accesos, sin modificar nada.',
}

export function roleDescription(role: string): string {
  return ROLE_DESCRIPTIONS[role] ?? ''
}
