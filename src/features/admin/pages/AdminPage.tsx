import { useState } from 'react'
import { usePermissions } from '../../../shared/auth'
import { cn } from '../../../shared/lib/cn'
import { BranchesPanel } from '../components/BranchesPanel'
import { CatalogsPanel } from '../components/CatalogsPanel'
import { HolidaysPanel } from '../components/HolidaysPanel'
import { RolesPanel } from '../components/RolesPanel'
import { StaffPanel } from '../components/StaffPanel'
import { UsersPanel } from '../components/UsersPanel'

interface AdminTab {
  value: string
  label: string
  /** Basta uno de estos permisos para ver la pestaña. */
  anyOf: readonly string[]
  panel: () => React.ReactElement
}

const TABS: readonly AdminTab[] = [
  { value: 'catalogos', label: 'Catálogos', anyOf: ['catalogs.catalog.view', 'admin.catalogs.manage'], panel: () => <CatalogsPanel /> },
  { value: 'sedes', label: 'Sedes y áreas', anyOf: ['admin.branches.view'], panel: () => <BranchesPanel /> },
  { value: 'feriados', label: 'Feriados', anyOf: ['admin.branches.view'], panel: () => <HolidaysPanel /> },
  { value: 'usuarios', label: 'Usuarios', anyOf: ['admin.users.manage'], panel: () => <UsersPanel /> },
  { value: 'roles', label: 'Roles', anyOf: ['admin.roles.manage'], panel: () => <RolesPanel /> },
  { value: 'personal', label: 'Personal', anyOf: ['staff.staff.view'], panel: () => <StaffPanel /> },
]

/** Administración de la clínica. Cada pestaña aparece solo si el usuario puede verla; la API valida cada operación. */
export function AdminPage() {
  const { canAny } = usePermissions()
  const tabs = TABS.filter((tab) => canAny(tab.anyOf))
  const [selected, setSelected] = useState(tabs[0]?.value ?? '')
  const current = tabs.find((tab) => tab.value === selected) ?? tabs[0]

  return (
    <section className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-on-surface">Administración</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Catálogos, sedes, áreas, feriados, personal, usuarios y roles de la clínica.
        </p>
      </header>

      {current ? (
        <>
          <div role="tablist" aria-label="Secciones de administración" className="flex gap-gutter-xs border-b border-outline-variant">
            {tabs.map((tab) => (
              <button
                key={tab.value}
                role="tab"
                id={`admin-tab-${tab.value}`}
                type="button"
                aria-selected={current.value === tab.value}
                aria-controls="admin-panel"
                onClick={() => setSelected(tab.value)}
                className={cn(
                  '-mb-px border-b-2 px-gutter-lg py-gutter-sm font-label text-label-lg focus-visible:outline-2 focus-visible:outline-primary',
                  current.value === tab.value ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div id="admin-panel" role="tabpanel" aria-labelledby={`admin-tab-${current.value}`}>
            {current.panel()}
          </div>
        </>
      ) : (
        <p className="font-body text-body-md text-on-surface-variant">No tienes secciones de administración disponibles.</p>
      )}
    </section>
  )
}
