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
