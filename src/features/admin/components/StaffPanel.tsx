import { Badge, Spinner } from '../../../shared/ui'
import { useStaff, type StaffMember } from '../api'

const STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  active: { label: 'Activo', tone: 'success' },
  terminated: { label: 'Dado de baja', tone: 'neutral' },
  suspended: { label: 'Suspendido', tone: 'warning' },
}

function CredentialBadge({ member }: { member: StaffMember }) {
  if (member.credentials.length === 0) return <span className="text-on-surface-variant">Sin credenciales</span>
  return (
    <Badge tone={member.professional_credential_valid ? 'success' : 'warning'}>
      {member.professional_credential_valid ? 'Colegiatura vigente' : 'Colegiatura no vigente'}
    </Badge>
  )
}

/** Personal de la clínica con su colegiatura (CMVP). Solo lectura; el alta y la baja llegan con su formulario. */
export function StaffPanel() {
  const staff = useStaff()

  if (staff.isLoading) return <Spinner />
  const rows = staff.data ?? []
  if (rows.length === 0) return <p className="font-body text-body-md text-on-surface-variant">No hay personal registrado.</p>

  return (
    <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
      <table className="w-full text-left font-body text-body-md">
        <caption className="sr-only">Personal de la clínica</caption>
        <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
          <tr>
            <th scope="col" className="px-gutter-md py-gutter-sm">Nombre</th>
            <th scope="col" className="px-gutter-md py-gutter-sm">Cargo</th>
            <th scope="col" className="px-gutter-md py-gutter-sm">Documento</th>
            <th scope="col" className="px-gutter-md py-gutter-sm">Credencial</th>
            <th scope="col" className="px-gutter-md py-gutter-sm">Estado</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {rows.map((member) => {
            const status = STATUS[member.status] ?? { label: member.status, tone: 'neutral' as const }
            return (
              <tr key={member.id}>
                <td className="px-gutter-md py-gutter-sm">{member.full_name}</td>
                <td className="px-gutter-md py-gutter-sm">{member.job_title ?? '—'}</td>
                <td className="px-gutter-md py-gutter-sm font-mono text-mono-md">{member.document_number}</td>
                <td className="px-gutter-md py-gutter-sm"><CredentialBadge member={member} /></td>
                <td className="px-gutter-md py-gutter-sm"><Badge tone={status.tone}>{status.label}</Badge></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
