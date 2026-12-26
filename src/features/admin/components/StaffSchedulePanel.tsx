import { useState, type FormEvent } from 'react'
import { usePermissions } from '../../../shared/auth'
import { Alert, Badge, Button, FormField, Input, Select, Tabs } from '../../../shared/ui'
import {
  useBranches,
  useStaffSchedule,
  useStaffScheduleMutations,
  type StaffAbsence,
  type StaffOnCall,
} from '../api'
import { fieldErrors, formMessage } from '../errors'
import { HoursEditor } from './HoursEditor'

const ABSENCE_KINDS = [
  { value: 'vacation', label: 'Vacaciones' },
  { value: 'leave', label: 'Licencia' },
  { value: 'sick', label: 'Descanso médico' },
  { value: 'permission', label: 'Permiso (por horas)' },
  { value: 'training', label: 'Capacitación' },
  { value: 'other', label: 'Otro' },
]

type Section = 'weekly' | 'absences' | 'on-call'

interface StaffSchedulePanelProps {
  staffId: string
  active: boolean
}

/** Horario de una persona: semanal por sede, ausencias (vacaciones, permisos) y guardias. Una persona sin horario propio sigue el de la sede. */
export function StaffSchedulePanel({ staffId, active }: StaffSchedulePanelProps) {
  const { can } = usePermissions()
  const canManage = can('staff.schedule.manage') && active
  const schedule = useStaffSchedule(staffId)
  const branches = useBranches()
  const mutations = useStaffScheduleMutations(staffId)
  const [section, setSection] = useState<Section>('weekly')

  if (schedule.isPending || branches.isPending) return <p className="font-body text-body-md text-on-surface-variant">Cargando horario…</p>
  if (schedule.isError || branches.isError) return <Alert tone="error">No se pudo cargar el horario.</Alert>

  return (
    <section aria-labelledby="schedule-title" className="flex flex-col gap-gutter-md">
      <h4 id="schedule-title" className="font-title text-title-md text-on-surface">
        Horario y ausencias
      </h4>
      <Tabs
        variant="pill"
        label="Secciones del horario"
        value={section}
        onChange={(value) => setSection(value as Section)}
        items={[
          { value: 'weekly', label: 'Horario semanal' },
          { value: 'absences', label: 'Ausencias' },
          { value: 'on-call', label: 'Guardias' },
        ]}
      />
      {section === 'weekly' && (
        <WeeklySection
          staffId={staffId}
          canManage={canManage}
          schedule={schedule.data}
          branches={branches.data.filter((branch) => branch.status === 'active')}
          mutation={mutations.setWeekly}
        />
      )}
      {section === 'absences' && <AbsencesSection canManage={canManage} absences={schedule.data.absences} mutations={mutations} />}
      {section === 'on-call' && (
        <OnCallSection canManage={canManage} onCall={schedule.data.on_call} branches={branches.data.filter((branch) => branch.status === 'active')} mutations={mutations} />
      )}
    </section>
  )
}

type Mutations = ReturnType<typeof useStaffScheduleMutations>

interface WeeklySectionProps {
  staffId: string
  canManage: boolean
  schedule: NonNullable<ReturnType<typeof useStaffSchedule>['data']>
  branches: { id: string; name: string }[]
  mutation: Mutations['setWeekly']
}

function WeeklySection({ staffId, canManage, schedule, branches, mutation }: WeeklySectionProps) {
  const [branchId, setBranchId] = useState(branches[0]?.id ?? '')
  const current = schedule.branches.find((entry) => entry.branch_id === branchId)

  if (branches.length === 0) return <p className="font-body text-body-md text-on-surface-variant">La clínica no tiene sedes activas.</p>

  return (
    <div className="flex flex-col gap-gutter-md">
      <p className="font-body text-body-md text-on-surface-variant">
        {current ? 'Atiende en esta sede solo en los horarios indicados.' : 'Sin horario propio en esta sede: sigue el horario de atención de la sede.'}
      </p>
      <div className="max-w-sm">
        <Select aria-label="Sede" value={branchId} onChange={setBranchId} options={branches.map((branch) => ({ value: branch.id, label: branch.name }))} />
      </div>
      <HoursEditor
        key={`${staffId}-${branchId}-${JSON.stringify(current?.ranges ?? [])}`}
        initial={current?.ranges ?? []}
        canManage={canManage}
        pending={mutation.isPending}
        error={mutation.error}
        saved={mutation.isSuccess}
        onSave={(ranges) => mutation.mutate({ branchId, ranges })}
      />
    </div>
  )
}

function dateLabel(date: string): string {
  const [year, month, day] = date.split('-')
  return `${day}/${month}/${year}`
}

function AbsencesSection({ canManage, absences, mutations }: { canManage: boolean; absences: StaffAbsence[]; mutations: Mutations }) {
  const [kind, setKind] = useState('vacation')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const errors = fieldErrors(mutations.addAbsence.error)
  const message = formMessage(mutations.addAbsence.error)
  const byHours = kind === 'permission'

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (from === '' || (!byHours && to === '') || mutations.addAbsence.isPending) return
    mutations.addAbsence.mutate(
      { kind, starts_on: from, ends_on: byHours ? from : to, ...(byHours && startTime !== '' && endTime !== '' ? { starts_time: startTime, ends_time: endTime } : {}) },
      {
        onSuccess: () => {
          setFrom('')
          setTo('')
          setStartTime('')
          setEndTime('')
        },
      },
    )
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {absences.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Sin ausencias registradas.</p>
      ) : (
        <ul className="divide-y divide-outline-variant rounded-lg border border-outline-variant">
          {absences.map((absence) => (
            <li key={absence.id} className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm">
              <div className="flex flex-col">
                <span className="font-label text-label-lg text-on-surface">
                  {absence.kind_label} · {dateLabel(absence.starts_on)}
                  {absence.ends_on !== absence.starts_on ? ` al ${dateLabel(absence.ends_on)}` : ''}
                  {absence.starts_time ? ` · ${absence.starts_time} a ${absence.ends_time}` : ''}
                </span>
                {absence.cancel_reason && <span className="font-label text-label-md text-on-surface-variant">{absence.cancel_reason}</span>}
              </div>
              <div className="flex items-center gap-gutter-sm">
                {absence.status === 'cancelled' && <Badge tone="neutral">Cancelada</Badge>}
                {canManage && absence.status === 'active' && (
                  <Button variant="danger-ghost" size="sm" aria-label={`Cancelar ${absence.kind_label.toLowerCase()} del ${dateLabel(absence.starts_on)}`} disabled={mutations.cancelAbsence.isPending} onClick={() => mutations.cancelAbsence.mutate({ id: absence.id })}>
                    Cancelar
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {formMessage(mutations.cancelAbsence.error) && <Alert tone="error">{formMessage(mutations.cancelAbsence.error)}</Alert>}
      {canManage && (
        <form onSubmit={submit} aria-label="Registrar ausencia" className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant p-gutter-md">
          {message && <Alert tone="error">{message}</Alert>}
          <div className="grid gap-gutter-md sm:grid-cols-2">
            <FormField label="Tipo de ausencia" error={errors.kind}>
              {(controlProps) => <Select {...controlProps} value={kind} onChange={setKind} options={ABSENCE_KINDS} />}
            </FormField>
            <FormField label={byHours ? 'Día' : 'Desde'} error={errors.starts_on}>
              {(controlProps) => <Input {...controlProps} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />}
            </FormField>
            {byHours ? (
              <>
                <FormField label="De" error={errors.starts_time}>
                  {(controlProps) => <Input {...controlProps} type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} />}
                </FormField>
                <FormField label="A" error={errors.ends_time}>
                  {(controlProps) => <Input {...controlProps} type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} />}
                </FormField>
              </>
            ) : (
              <FormField label="Hasta" error={errors.ends_on}>
                {(controlProps) => <Input {...controlProps} type="date" value={to} onChange={(event) => setTo(event.target.value)} />}
              </FormField>
            )}
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={mutations.addAbsence.isPending}>
              Registrar ausencia
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

function OnCallSection({ canManage, onCall, branches, mutations }: { canManage: boolean; onCall: StaffOnCall[]; branches: { id: string; name: string }[]; mutations: Mutations }) {
  const [branchId, setBranchId] = useState(branches[0]?.id ?? '')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const errors = fieldErrors(mutations.addOnCall.error)
  const message = formMessage(mutations.addOnCall.error)
  const branchName = (id: string) => branches.find((branch) => branch.id === id)?.name ?? 'Sede'

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (branchId === '' || date === '' || startTime === '' || endTime === '' || mutations.addOnCall.isPending) return
    mutations.addOnCall.mutate(
      { branch_id: branchId, on_date: date, starts_time: startTime, ends_time: endTime },
      {
        onSuccess: () => {
          setDate('')
          setStartTime('')
          setEndTime('')
        },
      },
    )
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      <p className="font-body text-body-md text-on-surface-variant">Una guardia suma horas de atención fuera del horario semanal, solo ese día.</p>
      {onCall.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Sin guardias registradas.</p>
      ) : (
        <ul className="divide-y divide-outline-variant rounded-lg border border-outline-variant">
          {onCall.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm">
              <span className="font-label text-label-lg text-on-surface">
                {dateLabel(entry.on_date)} · {entry.starts_time} a {entry.ends_time} · {branchName(entry.branch_id)}
              </span>
              <div className="flex items-center gap-gutter-sm">
                {entry.status === 'cancelled' && <Badge tone="neutral">Cancelada</Badge>}
                {canManage && entry.status === 'active' && (
                  <Button variant="danger-ghost" size="sm" aria-label={`Cancelar guardia del ${dateLabel(entry.on_date)}`} disabled={mutations.cancelOnCall.isPending} onClick={() => mutations.cancelOnCall.mutate(entry.id)}>
                    Cancelar
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {canManage && (
        <form onSubmit={submit} aria-label="Registrar guardia" className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant p-gutter-md">
          {message && <Alert tone="error">{message}</Alert>}
          <div className="grid gap-gutter-md sm:grid-cols-2">
            <FormField label="Sede" error={errors.branch_id}>
              {(controlProps) => <Select {...controlProps} value={branchId} onChange={setBranchId} options={branches.map((branch) => ({ value: branch.id, label: branch.name }))} />}
            </FormField>
            <FormField label="Día" error={errors.on_date}>
              {(controlProps) => <Input {...controlProps} type="date" value={date} onChange={(event) => setDate(event.target.value)} />}
            </FormField>
            <FormField label="De" error={errors.starts_time}>
              {(controlProps) => <Input {...controlProps} type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} />}
            </FormField>
            <FormField label="A" error={errors.ends_time}>
              {(controlProps) => <Input {...controlProps} type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} />}
            </FormField>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={mutations.addOnCall.isPending}>
              Registrar guardia
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
