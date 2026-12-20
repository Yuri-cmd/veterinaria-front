import { Icon, type IconName } from '../../../shared/ui'

export interface QuickAction {
  label: string
  icon: IconName
}

/** Accesos rápidos: solo se muestran los que el usuario puede ejecutar. Hoy no navegan (las pantallas llegan en H02+). */
export function QuickActionsCard({ actions }: { actions: readonly QuickAction[] }) {
  return (
    <article className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">Accesos rápidos</h2>
      <div className="flex flex-col gap-gutter-sm">
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            disabled
            title="Disponible en un hito posterior"
            className="inline-flex min-h-[44px] w-full items-center justify-start gap-gutter-sm rounded-base border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-label text-label-lg text-on-surface disabled:cursor-not-allowed disabled:opacity-70"
          >
            <Icon name={action.icon} className="text-[18px] text-primary" />
            {action.label}
          </button>
        ))}
      </div>
    </article>
  )
}
