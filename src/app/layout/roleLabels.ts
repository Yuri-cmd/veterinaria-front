const ROLE_LABELS: Record<string, string> = {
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

/** Texto para mostrar bajo el nombre del usuario: su primer rol, o "Plataforma" si no pertenece a una clínica. */
export function roleLabel(roles: readonly string[], isPlatformAdmin: boolean): string {
  if (isPlatformAdmin) {
    return 'Plataforma'
  }

  const first = roles[0]

  return first ? (ROLE_LABELS[first] ?? first) : 'Sin rol asignado'
}
