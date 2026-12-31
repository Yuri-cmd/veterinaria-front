import { useState } from 'react'
import { ApiError } from '../../../shared/api'
import { useActiveBranch } from '../../../shared/branch'
import { Button, Spinner } from '../../../shared/ui/atoms'
import { Alert, Tabs } from '../../../shared/ui/molecules'
import { useImportMutations, useImportTypes } from '../api'
import { BatchList } from '../components/BatchList'
import { ImportReportView } from '../components/ImportReportView'
import { downloadTemplate } from '../template'

const card = 'flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg'

export function ImportsPage() {
  const types = useImportTypes()
  const { preview, commit } = useImportMutations()
  const { active } = useActiveBranch()
  const [selected, setSelected] = useState('clients')
  const [file, setFile] = useState<File | null>(null)
  // Cambiar la clave vacía el selector de archivo, que no se puede controlar desde React.
  const [round, setRound] = useState(0)

  const type = types.data?.find((item) => item.type === selected)
  const reset = () => {
    preview.reset()
    commit.reset()
  }
  const failure = preview.error ?? commit.error

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-on-surface">Importar datos</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Trae lo que la clínica ya tiene en Excel; también reconoce columnas como «DNI» o «Mascota». Sigue este orden: clientes, pacientes, vacunas y citas.
        </p>
      </header>

      {types.isLoading && <Spinner />}
      {types.isError && <Alert tone="error">No se pudo cargar el importador.</Alert>}

      {types.data && type && (
        <>
          <Tabs
            label="Qué importar"
            items={types.data.map((item) => ({ value: item.type, label: item.label }))}
            value={selected}
            onChange={(value) => {
              setSelected(value)
              setFile(null)
              setRound((current) => current + 1)
              reset()
            }}
          />

          <section className={card} aria-label="1. Plantilla">
            <h2 className="font-title text-title-lg text-on-surface">1. Llena la plantilla</h2>
            <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-on-surface-variant">
              {type.columns.map((column) => (
                <li key={column.key}>
                  <strong className="text-on-surface">{column.key}</strong>
                  {column.required ? ' (obligatorio)' : ''}: {column.hint}
                </li>
              ))}
            </ul>
            {selected === 'vaccinations' && <Alert tone="info">Los productos deben existir antes en Vacunas → Catálogo y protocolos.</Alert>}
            <div>
              <Button variant="secondary" onClick={() => downloadTemplate(type)}>Descargar plantilla</Button>
            </div>
          </section>

          <section className={card} aria-label="2. Revisar">
            <h2 className="font-title text-title-lg text-on-surface">2. Revisa el archivo</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Sube tu Excel (.xlsx) o un CSV. Si tiene varias hojas, se lee la que se llama como lo que importas. Revisar no guarda nada.
              {type.needs_branch && (active ? ` Lo importado quedará en ${active.name}.` : ' Elige antes la sede activa.')}
            </p>
            <label className="flex flex-col gap-gutter-xs font-label text-label-lg text-on-surface">
              Archivo de Excel o CSV
              <input
                key={round}
                type="file"
                accept=".xlsx,.xls,.csv,.txt"
                className="font-body text-body-md text-on-surface-variant file:mr-gutter-md file:min-h-[44px] file:cursor-pointer file:rounded-base file:border file:border-outline-variant file:bg-surface-container-lowest file:px-gutter-lg file:font-label file:text-label-lg file:text-primary hover:file:bg-surface-container-low"
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null)
                  reset()
                }}
              />
            </label>
            <div>
              <Button disabled={!file || preview.isPending} onClick={() => file && preview.mutate({ type: selected, file })}>
                {preview.isPending ? 'Revisando…' : 'Revisar archivo'}
              </Button>
            </div>
            {failure && <Alert tone="error">{failure instanceof ApiError ? failure.message : 'No se pudo leer el archivo.'}</Alert>}
          </section>

          {preview.data && !commit.data && (
            <section className={card} aria-label="3. Importar">
              <h2 className="font-title text-title-lg text-on-surface">3. Importa</h2>
              <ImportReportView report={preview.data} />
              <div>
                <Button
                  disabled={preview.data.ready === 0 || commit.isPending || !file}
                  onClick={() => file && commit.mutate({ type: selected, file })}
                >
                  {commit.isPending ? 'Importando…' : `Importar ${preview.data.ready} ${preview.data.ready === 1 ? 'fila' : 'filas'}`}
                </Button>
              </div>
            </section>
          )}

          {commit.data && (
            <Alert tone="info">
              Importados {commit.data.batch.imported}. Quedaron fuera {commit.data.batch.skipped + commit.data.batch.errors}. Puedes deshacerlo abajo.
            </Alert>
          )}

          <section className="flex flex-col gap-gutter-md" aria-label="Importaciones anteriores">
            <h2 className="font-title text-title-lg text-on-surface">Importaciones anteriores</h2>
            <BatchList />
          </section>
        </>
      )}
    </div>
  )
}
