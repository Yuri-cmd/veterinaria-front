import { useState } from 'react'
import { usePermissions } from '../../../shared/auth'
import { MergeHistory } from '../../../shared/merge'
import { Alert, Badge, Button, Tabs } from '../../../shared/ui'
import { clientMessage, useClientMutations, type Client } from '../api'
import { ClientHistoryPanel } from './ClientHistoryPanel'
import { CHANNEL_LABEL, CONTACT_LABEL, KIND_LABEL, documentText } from '../labels'

interface ClientDetailProps {
  client: Client
  onEdit: () => void
  onMerge: () => void
  onClose: () => void
}

/** Ficha del cliente: datos, contactos, direcciones y preferencias; permite editar y activar o desactivar. */
export function ClientDetail({ client, onEdit, onMerge, onClose }: ClientDetailProps) {
  const permissions = usePermissions()
  const merged = client.status === 'merged'
  const canUpdate = permissions.can('clients.client.update') && !merged
  const canMerge = permissions.can('clients.client.merge')
  const [tab, setTab] = useState<'data' | 'history'>('data')
  const { update } = useClientMutations()
  const active = client.status === 'active'
  const message = clientMessage(update.error)

  return (
    <section aria-label={`Detalle de ${client.full_name}`} className="flex flex-col gap-gutter-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-title text-title-lg text-on-surface">{client.full_name}</h3>
          <p className="font-body text-body-md text-on-surface-variant">
            {KIND_LABEL[client.kind]} · {documentText(client.document_type, client.document_number)}
            {client.trade_name ? ` · ${client.trade_name}` : ''}
          </p>
          <Badge tone={active ? 'success' : 'neutral'}>{merged ? 'Fusionado' : active ? 'Activo' : 'Inactivo'}</Badge>
        </div>
        <div className="flex flex-wrap gap-gutter-sm">
          {canUpdate && (
            <Button variant="secondary" onClick={onEdit}>
              Editar
            </Button>
          )}
          {canMerge && !merged && (
            <Button variant="secondary" onClick={onMerge}>
              Fusionar con otro cliente
            </Button>
          )}
          {canUpdate && (
            <Button
              variant={active ? 'danger-ghost' : 'secondary'}
              disabled={update.isPending}
              onClick={() => update.mutate({ id: client.id, input: { status: active ? 'inactive' : 'active' }, lockVersion: client.lock_version })}
            >
              {active ? 'Desactivar' : 'Reactivar'}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cerrar detalle
          </Button>
        </div>
      </header>

      {message && <Alert tone="error">{message}</Alert>}
      {merged && <Alert tone="info">Este cliente se fusionó con otra ficha: sus pacientes, citas y contactos ya están allí. Si fue un error, se puede deshacer desde el historial de fusiones.</Alert>}

      <Tabs
        label="Secciones de la ficha"
        variant="pill"
        value={tab}
        onChange={(value) => setTab(value as 'data' | 'history')}
        items={[
          { value: 'data', label: 'Datos' },
          { value: 'history', label: 'Historial' },
        ]}
      />

      {tab === 'history' ? (
        <ClientHistoryPanel clientId={client.id} />
      ) : (
        <>
        <div className="grid gap-gutter-lg sm:grid-cols-2">
          <section aria-labelledby="client-contacts" className="flex flex-col gap-gutter-xs">
            <h4 id="client-contacts" className="font-title text-title-md text-on-surface">Contacto</h4>
            {client.contacts.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">Sin contactos registrados.</p>
            ) : (
              <ul className="flex flex-col gap-gutter-xs font-body text-body-md">
                {client.contacts.map((contact) => (
                  <li key={contact.id}>
                    <span className="text-on-surface-variant">{CONTACT_LABEL[contact.type]}: </span>
                    {contact.value}
                    {contact.is_primary && <span className="text-on-surface-variant"> (principal)</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="client-addresses" className="flex flex-col gap-gutter-xs">
            <h4 id="client-addresses" className="font-title text-title-md text-on-surface">Dirección</h4>
            {client.addresses.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">Sin dirección registrada.</p>
            ) : (
              <ul className="flex flex-col gap-gutter-xs font-body text-body-md">
                {client.addresses.map((address) => (
                  <li key={address.id}>{address.line}</li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section aria-labelledby="client-preferences" className="flex flex-col gap-gutter-xs">
          <h4 id="client-preferences" className="font-title text-title-md text-on-surface">Preferencias</h4>
          <p className="font-body text-body-md text-on-surface-variant">
            Prefiere {client.preferred_channel ? CHANNEL_LABEL[client.preferred_channel] : 'sin canal definido'}
            {client.preferred_schedule ? ` · ${client.preferred_schedule}` : ''}
          </p>
          <p className="font-body text-body-md text-on-surface-variant">
            {client.operational_opt_in ? 'Recibe avisos de citas y resultados' : 'No recibe avisos de citas ni resultados'} ·{' '}
            {client.marketing_opt_in ? 'Acepta promociones' : 'No acepta promociones'}
          </p>
        </section>

        <MergeHistory entity="client" recordId={client.id} canUndo={canMerge} />
        </>
      )}
    </section>
  )
}
