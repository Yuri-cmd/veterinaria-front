import { Alert, Button } from '../../../shared/ui'
import type { DuplicateCandidate } from '../api'
import { documentText, REASON_LABEL } from '../labels'

interface DuplicateNoticeProps {
  candidates: DuplicateCandidate[]
  /** El servidor rechazó el alta por parecerse a estos clientes: hay que decidir antes de seguir. */
  blocking?: boolean
  pending?: boolean
  onConfirm?: () => void
}

/** Muestra a qué clientes ya registrados se parece el que se está escribiendo, y por qué. */
export function DuplicateNotice({ candidates, blocking = false, pending = false, onConfirm }: DuplicateNoticeProps) {
  return (
    <Alert tone={blocking ? 'error' : 'info'}>
      <div className="flex flex-col gap-gutter-sm">
        <p className="font-label text-label-lg">{blocking ? 'Este cliente se parece a uno ya registrado.' : 'Ya hay clientes parecidos. Revisa antes de crear uno nuevo:'}</p>
        <ul className="flex flex-col gap-gutter-xs">
          {candidates.map((candidate) => (
            <li key={candidate.id} className="font-body text-body-md">
              <strong>{candidate.full_name}</strong> · {documentText(candidate.document_type, candidate.document_number)} ({candidate.reasons.map((reason) => REASON_LABEL[reason]).join(', ')})
            </li>
          ))}
        </ul>
        {blocking && onConfirm && (
          <div>
            <Button variant="secondary" size="sm" disabled={pending} onClick={onConfirm}>
              Es otro cliente, crear de todos modos
            </Button>
          </div>
        )}
      </div>
    </Alert>
  )
}
