import { useState, type FormEvent } from 'react'
import { usePermissions, useSession } from '../../../shared/auth'
import { Alert, Badge, Button, FormField, Input, Modal, Select, Spinner } from '../../../shared/ui'
import { useBranches, useHolidayMutations, useHolidays, type Holiday } from '../api'
import { fieldErrors, formMessage } from '../errors'

const WHOLE_CLINIC = ''

function formatDate(iso: string): string {
  // Se arma con UTC para que la fecha no cambie de día según la zona del navegador.
  return new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))
}

/** Feriados nacionales (calculados por la API) y días no laborables propios de la clínica o de una sede. */
export function HolidaysPanel() {
  const canManage = usePermissions().can('admin.branches.manage')
  const currentYear = new Date().getFullYear()
  const [year, setYear] = useState(currentYear)
  const holidays = useHolidays(year)
  const branches = useBranches()
  const mutations = useHolidayMutations()
  const [creating, setCreating] = useState(false)
  const [pendingRemoval, setPendingRemoval] = useState<string | null>(null)
  const [removalError, setRemovalError] = useState<string | null>(null)
  const timezone = useSession().data?.organization?.timezone
  const branchName = (id: string | null) => branches.data?.find((branch) => branch.id === id)?.name ?? 'Sede'

  const remove = (holiday: Holiday) => {
    setRemovalError(null)
    mutations.remove.mutate(holiday, {
      onSuccess: () => setPendingRemoval(null),
      onError: () => setRemovalError('No se pudo quitar el día. Inténtalo de nuevo.'),
    })
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex items-center gap-gutter-sm">
        <Button variant="secondary" size="sm" aria-label="Año anterior" onClick={() => setYear((current) => Math.max(2000, current - 1))}>
          ‹
        </Button>
        <h2 className="font-title text-title-lg text-on-surface tabular-nums" aria-live="polite">
          {year}
        </h2>
        <Button variant="secondary" size="sm" aria-label="Año siguiente" onClick={() => setYear((current) => Math.min(2100, current + 1))}>
          ›
        </Button>
      </div>

      {canManage && (
        <div>
          <Button
            onClick={() => {
              mutations.create.reset()
              setCreating(true)
            }}
          >
            Nuevo día no laborable
          </Button>
        </div>
      )}
      {canManage && creating && (
        <Modal label="Nuevo día no laborable" onClose={() => setCreating(false)}>
          <NewHolidayForm
            year={year}
            branches={branches.data ?? []}
            pending={mutations.create.isPending}
            error={mutations.create.error}
            onSubmit={(input, done) =>
              mutations.create.mutate(input, {
                onSuccess: () => {
                  done()
                  setCreating(false)
                },
              })
            }
          />
        </Modal>
      )}
      {removalError && <Alert tone="error">{removalError}</Alert>}

      {holidays.isLoading ? (
        <Spinner />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
          <table className="w-full text-left font-body text-body-md">
            <caption className="sr-only">Feriados y días no laborables de {year}</caption>
            <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm">Fecha</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Nombre</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Alcance</th>
                {canManage && <th scope="col" className="px-gutter-md py-gutter-sm"><span className="sr-only">Acciones</span></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {(holidays.data ?? []).map((holiday) => (
                <tr key={holiday.id ?? `nacional-${holiday.date}`}>
                  <td className="px-gutter-md py-gutter-sm capitalize">{formatDate(holiday.date)}</td>
                  <td className="px-gutter-md py-gutter-sm">{holiday.name}</td>
                  <td className="px-gutter-md py-gutter-sm">
                    <Badge tone={holiday.national ? 'neutral' : 'success'}>
                      {holiday.national ? 'Nacional' : holiday.branch_id ? branchName(holiday.branch_id) : 'Toda la clínica'}
                    </Badge>
                  </td>
                  {canManage && (
                    <td className="px-gutter-md py-gutter-xs text-right">
                      {holiday.national ? (
                        <span className="text-on-surface-variant">—</span>
                      ) : pendingRemoval === holiday.id ? (
                        <span className="flex justify-end gap-gutter-xs">
                          <Button variant="secondary" size="sm" onClick={() => setPendingRemoval(null)}>
                            Cancelar
                          </Button>
                          <Button variant="danger" size="sm" onClick={() => remove(holiday)} disabled={mutations.remove.isPending}>
                            Confirmar
                          </Button>
                        </span>
                      ) : (
                        <Button variant="danger-ghost" size="sm" aria-label={`Quitar ${holiday.name}`} onClick={() => setPendingRemoval(holiday.id)}>
                          Quitar
                        </Button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="font-label text-label-md text-on-surface-variant">
        Los feriados nacionales se calculan solos para cada año. Un feriado extraordinario se registra como día no laborable propio.
        {timezone ? ` Las fechas son calendario de ${timezone}.` : ''}
      </p>
    </div>
  )
}

interface NewHolidayFormProps {
  year: number
  branches: { id: string; name: string }[]
  pending: boolean
  error: unknown
  onSubmit: (input: { date: string; name: string; branch_id: string | null }, done: () => void) => void
}

function NewHolidayForm({ year, branches, pending, error, onSubmit }: NewHolidayFormProps) {
  const [date, setDate] = useState('')
  const [name, setName] = useState('')
  const [branchId, setBranchId] = useState(WHOLE_CLINIC)
  const errors = fieldErrors(error)
  const message = formMessage(error)
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && name.trim().length >= 3

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || pending) return
    onSubmit({ date, name: name.trim(), branch_id: branchId === WHOLE_CLINIC ? null : branchId }, () => {
      setName('')
      setDate('')
    })
  }

  return (
    <form
      onSubmit={submit}
      aria-label="Nuevo día no laborable"
      className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md"
    >
      <h3 className="font-title text-title-md text-on-surface">Nuevo día no laborable</h3>
      {message && <Alert tone="error">{message}</Alert>}
      <div className="grid items-start gap-gutter-md sm:grid-cols-[11rem_1fr_16rem]">
        <div>
          <FormField label="Fecha" error={errors.date}>
            {(controlProps) => (
              <Input {...controlProps} type="date" min={`${year}-01-01`} max={`${year}-12-31`} value={date} onChange={(event) => setDate(event.target.value)} />
            )}
          </FormField>
        </div>
        <div>
          <FormField label="Nombre" error={errors.name}>
            {(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}
          </FormField>
        </div>
        <div>
          <FormField label="Alcance" error={errors.branch_id}>
            {(controlProps) => (
              <Select
                {...controlProps}
                value={branchId}
                onChange={setBranchId}
                options={[{ value: WHOLE_CLINIC, label: 'Toda la clínica' }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
              />
            )}
          </FormField>
        </div>
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={!valid || pending}>
          Agregar
        </Button>
      </div>
    </form>
  )
}
