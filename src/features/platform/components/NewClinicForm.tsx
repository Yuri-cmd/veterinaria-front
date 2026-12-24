import { useState } from 'react'
import { Button, FormField, Input, Spinner, StepForm } from '../../../shared/ui'
import { platformFieldErrors, platformMessage, useCreateClinic, usePlatformCatalog, type CreatedClinic } from '../api'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Alta de una clínica en 3 pasos: la clínica, su primera sede con su administrador y el plan. */
export function NewClinicForm({ onCancel, onCreated }: { onCancel: () => void; onCreated: (clinic: CreatedClinic) => void }) {
  const create = useCreateClinic()
  const catalog = usePlatformCatalog()
  const [legalName, setLegalName] = useState('')
  const [tradeName, setTradeName] = useState('')
  const [ruc, setRuc] = useState('')
  const [branchName, setBranchName] = useState('Sede principal')
  const [adminName, setAdminName] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [plan, setPlan] = useState('')
  const errors = platformFieldErrors(create.error)
  const message = errors && Object.keys(errors).length > 0 ? null : platformMessage(create.error)
  const planChosen = plan || catalog.data?.plans[1]?.key || catalog.data?.plans[0]?.key || ''

  const clinicFields = (
    <div className="grid items-start gap-gutter-md sm:grid-cols-2">
      <FormField label="Razón social" error={errors.legal_name}>
        {(controlProps) => <Input {...controlProps} value={legalName} onChange={(event) => setLegalName(event.target.value)} />}
      </FormField>
      <FormField label="Nombre comercial (opcional)" error={errors.trade_name}>
        {(controlProps) => <Input {...controlProps} value={tradeName} onChange={(event) => setTradeName(event.target.value)} />}
      </FormField>
      <FormField label="RUC" error={errors.ruc} hint="11 dígitos.">
        {(controlProps) => <Input {...controlProps} inputMode="numeric" maxLength={11} value={ruc} onChange={(event) => setRuc(event.target.value.replace(/\D/g, ''))} />}
      </FormField>
    </div>
  )

  const adminFields = (
    <div className="grid items-start gap-gutter-md sm:grid-cols-2">
      <FormField label="Nombre de la primera sede" error={errors.branch_name}>
        {(controlProps) => <Input {...controlProps} value={branchName} onChange={(event) => setBranchName(event.target.value)} />}
      </FormField>
      <div className="hidden sm:block" aria-hidden="true" />
      <FormField label="Nombre del administrador" error={errors.admin_name}>
        {(controlProps) => <Input {...controlProps} value={adminName} onChange={(event) => setAdminName(event.target.value)} />}
      </FormField>
      <FormField label="Correo del administrador" error={errors.admin_email} hint="Le llegará un enlace para crear su contraseña.">
        {(controlProps) => <Input {...controlProps} type="email" value={adminEmail} onChange={(event) => setAdminEmail(event.target.value)} />}
      </FormField>
    </div>
  )

  const planFields = catalog.data ? (
    <div role="radiogroup" aria-label="Plan" className="grid gap-gutter-sm sm:grid-cols-3">
      {catalog.data.plans.map((entry) => {
        const limit = entry.limits.max_branches
        return (
          <label
            key={entry.key}
            className="flex cursor-pointer items-start gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md transition-colors duration-120 ease-out hover:bg-surface-container-low has-[:checked]:border-primary has-[:checked]:bg-secondary-container/30 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary"
          >
            <input type="radio" name="plan" className="mt-1 size-4 shrink-0 accent-primary" checked={planChosen === entry.key} onChange={() => setPlan(entry.key)} />
            <span className="flex flex-col gap-gutter-xs">
              <span className="font-title text-title-md text-on-surface">{entry.label}</span>
              <span className="font-body text-body-md text-on-surface-variant">
                {entry.features.length} módulos · {limit === null ? 'sedes ilimitadas' : limit === 1 ? '1 sede' : `${limit} sedes`}
              </span>
            </span>
          </label>
        )
      })}
    </div>
  ) : (
    <Spinner label="Cargando planes" />
  )

  return (
    <StepForm
      title="Nueva clínica"
      submitLabel="Crear clínica"
      pending={create.isPending}
      message={message}
      errors={errors}
      onCancel={onCancel}
      onSubmit={() =>
        create.mutate(
          {
            legal_name: legalName.trim(),
            trade_name: tradeName.trim() === '' ? null : tradeName.trim(),
            ruc,
            branch_name: branchName.trim(),
            admin_name: adminName.trim(),
            admin_email: adminEmail.trim(),
            plan: planChosen,
          },
          { onSuccess: (clinic) => onCreated(clinic) },
        )
      }
      steps={[
        { label: 'Clínica', valid: legalName.trim().length >= 3 && ruc.length === 11, errorFields: ['legal_name', 'trade_name', 'ruc'], content: clinicFields },
        {
          label: 'Sede y administrador',
          valid: branchName.trim().length >= 2 && adminName.trim().length >= 3 && EMAIL.test(adminEmail.trim()),
          errorFields: ['branch_name', 'admin_name', 'admin_email'],
          content: adminFields,
        },
        { label: 'Plan', valid: planChosen !== '', errorFields: ['plan'], content: planFields },
      ]}
    />
  )
}

/** Confirmación tras crear la clínica. */
export function ClinicCreated({ clinic, onDone }: { clinic: CreatedClinic; onDone: () => void }) {
  return (
    <div role="status" className="flex flex-col gap-gutter-md rounded-lg border border-primary bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">Clínica creada: {clinic.name}</h2>
      <p className="font-body text-body-md text-on-surface-variant">
        Enviamos a <strong>{clinic.admin_email}</strong> un enlace para que cree su contraseña y entre. Ya tiene su primera sede y los perfiles base.
      </p>
      <div>
        <Button onClick={onDone}>Volver a las clínicas</Button>
      </div>
    </div>
  )
}
