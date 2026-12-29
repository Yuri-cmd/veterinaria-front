import { useSession } from '../../../shared/auth'
import { useActiveBranch } from '../../../shared/branch'
import { printHtml } from '../../../shared/print'
import { Button } from '../../../shared/ui'
import { useScales } from '../api'
import { buildBlankTriage } from '../blankTriage'

/** Imprime el triaje en blanco, para tenerlo a mano por si se cae el sistema. */
export function BlankTriageButton() {
  const session = useSession().data
  const scales = useScales()
  const branch = useActiveBranch().active

  return (
    <Button
      variant="secondary"
      disabled={scales.isLoading}
      onClick={() =>
        printHtml(
          buildBlankTriage((scales.data?.priorities ?? []).map((priority) => priority.label), { organization: session?.organization?.name ?? '', branch: branch?.name ?? null }),
        )
      }
    >
      Hoja de triaje en blanco
    </Button>
  )
}
