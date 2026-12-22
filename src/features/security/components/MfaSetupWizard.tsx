import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Alert, Button, FormField, IconInput, PasswordInput } from '../../../shared/ui'
import { useBeginMfaSetup, useConfirmMfaSetup, type MfaSetupData } from '../api/useMfa'
import { codeSchema, passwordSchema, serverMessage, type CodeValues, type PasswordValues } from '../api/schemas'
import { QrCode } from './QrCode'

export interface MfaSetupWizardProps {
  onActivated: (recoveryCodes: string[]) => void
}

/** Alta de la verificación en dos pasos: contraseña → escanear el QR → confirmar con un código. */
export function MfaSetupWizard({ onActivated }: MfaSetupWizardProps) {
  const [setup, setSetup] = useState<MfaSetupData | null>(null)

  return setup ? (
    <ScanStep setup={setup} onActivated={onActivated} />
  ) : (
    <PasswordStep onReady={setSetup} />
  )
}

function PasswordStep({ onReady }: { onReady: (setup: MfaSetupData) => void }) {
  const begin = useBeginMfaSetup()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema), defaultValues: { password: '' } })

  return (
    <form
      noValidate
      aria-label="Activar verificación en dos pasos"
      onSubmit={handleSubmit((values) => begin.mutate(values.password, { onSuccess: onReady }))}
      className="flex max-w-md flex-col gap-gutter-md"
    >
      <p className="font-body text-body-md text-on-surface-variant">
        Necesitarás una aplicación de autenticación (Google Authenticator, Microsoft Authenticator, 1Password…). Para
        empezar, confirma tu contraseña.
      </p>
      <FormField label="Contraseña" error={errors.password?.message ?? (begin.isError ? serverMessage(begin.error, 'password') : undefined)}>
        {(control) => <PasswordInput {...control} autoComplete="current-password" {...register('password')} />}
      </FormField>
      <Button type="submit" disabled={begin.isPending} className="self-start">
        {begin.isPending ? 'Preparando…' : 'Continuar'}
      </Button>
    </form>
  )
}

function ScanStep({ setup, onActivated }: { setup: MfaSetupData; onActivated: (codes: string[]) => void }) {
  const confirm = useConfirmMfaSetup()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CodeValues>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } })

  return (
    <div className="flex flex-col gap-gutter-lg md:flex-row md:items-start">
      <div className="flex flex-col items-center gap-gutter-sm">
        <QrCode value={setup.otpauth_uri} label="Código QR para configurar la aplicación de autenticación" />
        <p className="max-w-48 text-center font-label text-label-md text-on-surface-variant">
          Escanéalo con tu aplicación de autenticación.
        </p>
      </div>

      <form
        noValidate
        aria-label="Confirmar código"
        onSubmit={handleSubmit((values) => confirm.mutate(values.code, { onSuccess: onActivated }))}
        className="flex max-w-md flex-1 flex-col gap-gutter-md"
      >
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-on-surface">¿No puedes escanear? Ingresa esta clave</span>
          <code className="break-all rounded-base bg-surface-container-low px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface">
            {setup.secret}
          </code>
        </div>

        {confirm.isError && !errors.code ? <Alert tone="error">{serverMessage(confirm.error, 'code')}</Alert> : null}

        <FormField label="Código de 6 dígitos" error={errors.code?.message} hint="Ingresa el código que muestra tu aplicación.">
          {(control) => (
            <IconInput
              {...control}
              icon="lock"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              {...register('code')}
            />
          )}
        </FormField>
        <Button type="submit" disabled={confirm.isPending} className="self-start">
          {confirm.isPending ? 'Verificando…' : 'Activar'}
        </Button>
      </form>
    </div>
  )
}
