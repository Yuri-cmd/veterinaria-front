import { cn } from '../../../shared/lib/cn'
import type { BlockOnDay } from '../blocks'

interface BlockNoticeProps {
  blocks: readonly BlockOnDay[]
  /** En la semana y el mes cada día es angosto: solo recurso y tramo. */
  compact?: boolean
}

/** Aviso de que un recurso no se puede reservar ese día: qué recurso, en qué tramo y por qué. */
export function BlockNotice({ blocks, compact = false }: BlockNoticeProps) {
  if (blocks.length === 0) return null

  return (
    <ul aria-label="Recursos bloqueados" className="flex flex-col gap-gutter-xs">
      {blocks.map((block) => (
        <li
          key={block.id}
          title={`${block.resource}: ${block.reason}`}
          className={cn(
            'rounded-md border border-dashed border-outline bg-surface-container-low font-label text-on-surface-variant',
            compact ? 'px-gutter-xs py-0.5 text-label-md' : 'flex flex-wrap items-center gap-x-gutter-sm px-gutter-md py-gutter-sm text-label-lg',
          )}
        >
          <span className="text-on-surface">Bloqueado · {block.resource}</span>
          <span className="tabular-nums"> {block.span}</span>
          {!compact && <span className="font-body text-body-md"> · {block.reason}</span>}
        </li>
      ))}
    </ul>
  )
}
