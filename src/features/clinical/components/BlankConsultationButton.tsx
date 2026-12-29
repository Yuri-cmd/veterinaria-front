import { useSession } from '../../../shared/auth'
import { useActiveBranch } from '../../../shared/branch'
import { printHtml } from '../../../shared/print'
import { Button } from '../../../shared/ui'
import { useEncounterForm } from '../api'
import { buildBlankConsultation } from '../blankConsultation'

/** Imprime la consulta en blanco, para tenerla a mano por si se cae el sistema. */
export function BlankConsultationButton() {
  const session = useSession().data
  const definition = useEncounterForm().data
  const branch = useActiveBranch().active

  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={!definition}
      onClick={() => definition && printHtml(buildBlankConsultation(definition, { organization: session?.organization?.name ?? '', branch: branch?.name ?? null }))}
    >
      Imprimir hoja en blanco
    </Button>
  )
}
