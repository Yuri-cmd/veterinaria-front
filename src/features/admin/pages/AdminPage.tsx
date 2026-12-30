import { useState } from 'react'
import { usePermissions } from '../../../shared/auth'
import { Tabs } from '../../../shared/ui'
import { BranchesPanel } from '../components/BranchesPanel'
import { BranchListPanel } from '../components/BranchListPanel'
import { CatalogsPanel } from '../components/CatalogsPanel'
import { DiagnosesPanel } from '../components/DiagnosesPanel'
import { ContraindicationsPanel } from '../components/ContraindicationsPanel'
import { ClinicalFormsPanel } from '../components/ClinicalFormsPanel'
import { ClinicDataPanel, ClinicPlanPanel, ClinicSecurityView } from '../components/ClinicPanels'
import { HolidaysPanel } from '../components/HolidaysPanel'
import { MedicationsPanel } from '../components/MedicationsPanel'
import { RolesPanel } from '../components/RolesPanel'
import { BlocksPanel } from '../components/BlocksPanel'
import { ServicesPanel } from '../components/ServicesPanel'
import { StaffPanel } from '../components/StaffPanel'
import { UsersPanel } from '../components/UsersPanel'

interface AdminView {
  value: string
  label: string
  /** Basta uno de estos permisos para ver la vista. */
  anyOf: readonly string[]
  panel: () => React.ReactElement
}

interface AdminSection {
  value: string
  label: string
  /** Una frase para quien no sabe qué encontrará aquí. */
  hint: string
  views: readonly AdminView[]
}

const BRANCHES = ['admin.branches.view'] as const
const ORGANIZATION = ['admin.organization.view'] as const

/** Cuatro secciones en vez de pestañas sueltas: cada una agrupa lo que se administra junto. */
const SECTIONS: readonly AdminSection[] = [
  {
    value: 'clinica',
    label: 'Mi clínica',
    hint: 'Los datos de tu clínica, su seguridad y el plan que tienes contratado.',
    views: [
      { value: 'datos', label: 'Datos', anyOf: ORGANIZATION, panel: () => <ClinicDataPanel /> },
      { value: 'seguridad', label: 'Seguridad', anyOf: ORGANIZATION, panel: () => <ClinicSecurityView /> },
      { value: 'plan', label: 'Plan', anyOf: ORGANIZATION, panel: () => <ClinicPlanPanel /> },
    ],
  },
  {
    value: 'sedes',
    label: 'Sedes',
    hint: 'Cuándo atiende cada sede y con qué espacios cuenta.',
    views: [
      { value: 'sedes', label: 'Mis sedes', anyOf: BRANCHES, panel: () => <BranchListPanel /> },
      { value: 'horario', label: 'Horario', anyOf: BRANCHES, panel: () => <BranchesPanel view="horario" /> },
      { value: 'areas', label: 'Áreas', anyOf: BRANCHES, panel: () => <BranchesPanel view="areas" /> },
      { value: 'recursos', label: 'Recursos', anyOf: BRANCHES, panel: () => <BranchesPanel view="recursos" /> },
      { value: 'feriados', label: 'Feriados', anyOf: BRANCHES, panel: () => <HolidaysPanel /> },
    ],
  },
  {
    value: 'agenda',
    label: 'Agenda',
    hint: 'Qué se puede agendar en la clínica, cuánto dura cada cosa y cuándo un recurso no se puede usar.',
    views: [
      { value: 'servicios', label: 'Servicios', anyOf: ['scheduling.service.manage'], panel: () => <ServicesPanel /> },
      { value: 'bloqueos', label: 'Bloqueos', anyOf: ['scheduling.resource_block.manage'], panel: () => <BlocksPanel /> },
    ],
  },
  {
    value: 'farmacia',
    label: 'Farmacia',
    hint: 'Los medicamentos que se recetan, sus dosis máximas por especie y con qué condiciones no van.',
    views: [
      { value: 'medicamentos', label: 'Medicamentos', anyOf: ['pharmacy.medication.manage'], panel: () => <MedicationsPanel /> },
      { value: 'contraindicaciones', label: 'Contraindicaciones', anyOf: ['pharmacy.medication.manage'], panel: () => <ContraindicationsPanel /> },
    ],
  },
  {
    value: 'equipo',
    label: 'Equipo',
    hint: 'Quién trabaja en la clínica, con qué acceso y qué puede hacer.',
    views: [
      { value: 'usuarios', label: 'Usuarios', anyOf: ['admin.users.manage'], panel: () => <UsersPanel /> },
      { value: 'personal', label: 'Personal', anyOf: ['staff.staff.view'], panel: () => <StaffPanel /> },
      { value: 'roles', label: 'Roles y permisos', anyOf: ['admin.roles.manage'], panel: () => <RolesPanel /> },
    ],
  },
  {
    value: 'catalogos',
    label: 'Catálogos',
    hint: 'Las listas que usa el sistema: especies, razas, unidades, vías de administración, diagnósticos…',
    views: [
      { value: 'catalogos', label: 'Listas', anyOf: ['catalogs.catalog.view', 'admin.catalogs.manage'], panel: () => <CatalogsPanel /> },
      { value: 'diagnosticos', label: 'Diagnósticos', anyOf: ['clinical.diagnosis.manage'], panel: () => <DiagnosesPanel /> },
      { value: 'formularios', label: 'Formularios de consulta', anyOf: ['clinical.form.manage'], panel: () => <ClinicalFormsPanel /> },
    ],
  },
]

/** Administración de la clínica. Cada vista aparece solo si el usuario puede verla; la API valida cada operación. */
export function AdminPage() {
  const { canAny } = usePermissions()
  const sections = SECTIONS.map((section) => ({ ...section, views: section.views.filter((view) => canAny(view.anyOf)) })).filter(
    (section) => section.views.length > 0,
  )
  const [sectionValue, setSectionValue] = useState(sections[0]?.value ?? '')
  const [viewValues, setViewValues] = useState<Record<string, string>>({})
  const section = sections.find((entry) => entry.value === sectionValue) ?? sections[0]
  const view = section?.views.find((entry) => entry.value === viewValues[section.value]) ?? section?.views[0]

  return (
    <section className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-on-surface">Administración</h1>
        <p className="font-body text-body-md text-on-surface-variant">{section?.hint ?? 'Configura tu clínica.'}</p>
      </header>

      {section && view ? (
        <>
          <Tabs
            label="Secciones de administración"
            items={sections.map(({ value, label }) => ({ value, label }))}
            value={section.value}
            onChange={setSectionValue}
          />
          {section.views.length > 1 && (
            <Tabs
              variant="pill"
              label={`Vistas de ${section.label}`}
              items={section.views.map(({ value, label }) => ({ value, label }))}
              value={view.value}
              onChange={(next) => setViewValues((current) => ({ ...current, [section.value]: next }))}
            />
          )}
          <div role="region" aria-label={view.label}>
            {view.panel()}
          </div>
        </>
      ) : (
        <p className="font-body text-body-md text-on-surface-variant">No tienes secciones de administración disponibles.</p>
      )}
    </section>
  )
}
