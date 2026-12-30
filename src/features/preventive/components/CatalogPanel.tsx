import { useState } from 'react'
import { useCatalog } from '../../../shared/catalogs'
import { Alert, Badge, Button, CheckboxField, FormField, Input, Modal, Select, Spinner } from '../../../shared/ui'
import { preventiveMessage, usePreventiveMutations, useProducts, type Product, type Protocol } from '../api'
import { FormShell } from './FormShell'

const KINDS = [
  { value: 'vaccine', label: 'Vacuna' },
  { value: 'deworming_internal', label: 'Desparasitación interna' },
  { value: 'deworming_external', label: 'Desparasitación externa' },
]

function ProductForm({ product, onDone }: { product: Product | null; onDone: () => void }) {
  const species = useCatalog('species').data ?? []
  const { saveProduct } = usePreventiveMutations()
  const [name, setName] = useState(product?.name ?? '')
  const [kind, setKind] = useState<string>(product?.kind ?? 'vaccine')
  const [applies, setApplies] = useState<string[]>(product?.species ?? [])
  const [route, setRoute] = useState(product?.route ?? '')
  const [active, setActive] = useState(product?.is_active ?? true)

  return (
    <FormShell
      title={product ? `Editar ${product.name}` : 'Nuevo producto'}
      submitLabel="Guardar producto"
      busy={saveProduct.isPending}
      disabled={name.trim().length < 2}
      error={saveProduct.isError ? preventiveMessage(saveProduct.error) : null}
      onCancel={onDone}
      onSubmit={() => saveProduct.mutate({ id: product?.id, name, kind, species: applies, route: route || null, is_active: active }, { onSuccess: onDone })}
    >
      <FormField label="Nombre">{(props) => <Input {...props} value={name} onChange={(event) => setName(event.target.value)} />}</FormField>
      <Select aria-label="Tipo" options={KINDS} value={kind} onChange={setKind} />
      <fieldset className="flex flex-col gap-gutter-xs">
        <legend className="font-label text-label-lg text-on-surface">Especies (ninguna marcada = todas)</legend>
        <div className="flex flex-wrap gap-gutter-md">
          {species.map((option) => (
            <CheckboxField key={option.code} label={option.name} checked={applies.includes(option.code)} onChange={(event) => setApplies((current) => (event.target.checked ? [...current, option.code] : current.filter((code) => code !== option.code)))} />
          ))}
        </div>
      </fieldset>
      <FormField label="Vía de aplicación (opcional)">{(props) => <Input {...props} value={route} onChange={(event) => setRoute(event.target.value)} />}</FormField>
      <CheckboxField label="Activo" checked={active} onChange={(event) => setActive(event.target.checked)} />
    </FormShell>
  )
}

function ProtocolForm({ product, protocol, onDone }: { product: Product; protocol: Protocol | null; onDone: () => void }) {
  const species = useCatalog('species').data ?? []
  const { saveProtocol } = usePreventiveMutations()
  const [name, setName] = useState(protocol?.name ?? '')
  const [target, setTarget] = useState(protocol?.species ?? product.species[0] ?? '')
  const [doses, setDoses] = useState(String(protocol?.series_doses ?? 1))
  const [interval, setDoseInterval] = useState(String(protocol?.dose_interval_days ?? ''))
  const [booster, setBooster] = useState(String(protocol?.booster_interval_days ?? ''))
  const [age, setAge] = useState(String(protocol?.min_age_weeks ?? ''))
  const [active, setActive] = useState(protocol?.is_active ?? true)
  const number = (value: string) => (value === '' ? null : Number(value))
  const options = species.filter((option) => product.species.length === 0 || product.species.includes(option.code))

  return (
    <FormShell
      title={`Protocolo de ${product.name}`}
      submitLabel="Guardar protocolo"
      busy={saveProtocol.isPending}
      disabled={name.trim().length < 2 || target === ''}
      error={saveProtocol.isError ? preventiveMessage(saveProtocol.error) : null}
      onCancel={onDone}
      onSubmit={() =>
        saveProtocol.mutate(
          { id: protocol?.id, product_id: product.id, name, species: target, series_doses: Number(doses), dose_interval_days: number(interval), booster_interval_days: number(booster), min_age_weeks: number(age), condition_note: protocol?.condition_note ?? null, is_active: active },
          { onSuccess: onDone },
        )
      }
    >
      <FormField label="Nombre del protocolo">{(props) => <Input {...props} value={name} onChange={(event) => setName(event.target.value)} />}</FormField>
      <Select aria-label="Especie" options={[{ value: '', label: 'Elige la especie' }, ...options.map((option) => ({ value: option.code, label: option.name }))]} value={target} onChange={setTarget} />
      <div className="grid gap-gutter-md sm:grid-cols-2">
        <FormField label="Dosis de la serie inicial">{(props) => <Input {...props} type="number" min={1} max={10} value={doses} onChange={(event) => setDoses(event.target.value)} />}</FormField>
        <FormField label="Días entre dosis de la serie">{(props) => <Input {...props} type="number" min={1} value={interval} onChange={(event) => setDoseInterval(event.target.value)} />}</FormField>
        <FormField label="Refuerzo cada (días)">{(props) => <Input {...props} type="number" min={1} value={booster} onChange={(event) => setBooster(event.target.value)} />}</FormField>
        <FormField label="Edad mínima (semanas)">{(props) => <Input {...props} type="number" min={0} value={age} onChange={(event) => setAge(event.target.value)} />}</FormField>
      </div>
      <CheckboxField label="Activo" checked={active} onChange={(event) => setActive(event.target.checked)} />
    </FormShell>
  )
}

type Dialog = { kind: 'product'; product: Product | null } | { kind: 'protocol'; product: Product; protocol: Protocol | null }

const describe = (protocol: Protocol) =>
  [`${protocol.series_doses} dosis`, protocol.dose_interval_days && `cada ${protocol.dose_interval_days} días`, protocol.booster_interval_days && `refuerzo cada ${protocol.booster_interval_days} días`].filter(Boolean).join(' · ')

/** Productos y protocolos que define la dirección médica. El sistema no trae ninguno. */
export function CatalogPanel() {
  const products = useProducts()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const close = () => setDialog(null)

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex justify-end">
        <Button onClick={() => setDialog({ kind: 'product', product: null })}>+ Nuevo producto</Button>
      </div>
      {products.isLoading ? (
        <Spinner />
      ) : products.isError ? (
        <Alert tone="error">No se pudo cargar el catálogo.</Alert>
      ) : products.data?.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Aún no hay productos. Crea las vacunas y antiparasitarios que usa la clínica.</p>
      ) : (
        <ul aria-label="Productos preventivos" className="flex flex-col gap-gutter-sm">
          {products.data?.map((product) => (
            <li key={product.id} className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                <span className="font-title text-title-md text-on-surface">
                  {product.name} <span className="font-body text-body-md text-on-surface-variant">· {product.kind_label}</span>
                </span>
                <div className="flex items-center gap-gutter-sm">
                  {!product.is_active && <Badge tone="neutral">Desactivado</Badge>}
                  <Button variant="ghost" size="sm" aria-label={`Editar ${product.name}`} onClick={() => setDialog({ kind: 'product', product })}>Editar</Button>
                  <Button variant="secondary" size="sm" aria-label={`Nuevo protocolo de ${product.name}`} onClick={() => setDialog({ kind: 'protocol', product, protocol: null })}>+ Protocolo</Button>
                </div>
              </div>
              {product.protocols.map((protocol) => (
                <div key={protocol.id} className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-md text-on-surface-variant">
                    {protocol.name}: {describe(protocol)}
                    {protocol.is_active ? '' : ' (desactivado)'}
                  </span>
                  <Button variant="ghost" size="sm" aria-label={`Editar el protocolo ${protocol.name}`} onClick={() => setDialog({ kind: 'protocol', product, protocol })}>Editar</Button>
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
      {dialog && (
        <Modal label="Catálogo preventivo" onClose={close}>
          {dialog.kind === 'product' ? <ProductForm product={dialog.product} onDone={close} /> : <ProtocolForm product={dialog.product} protocol={dialog.protocol} onDone={close} />}
        </Modal>
      )}
    </div>
  )
}
