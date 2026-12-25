import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { usePermissions } from '../../../shared/auth'
import { Icon, Spinner } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import { useGlobalSearch } from '../api'

interface Result {
  key: string
  to: string
  icon: 'person_add' | 'pets'
  title: string
  detail: string
}

/**
 * Buscador de la barra superior: una sola caja que encuentra clientes y pacientes y lleva directo a su ficha.
 * Solo busca en lo que la persona tiene permiso de ver. Flechas para moverse, Enter para abrir, Escape para cerrar.
 */
export function GlobalSearch() {
  const { can } = usePermissions()
  const canClients = can('clients.client.view')
  const canPatients = can('patients.patient.view')
  const navigate = useNavigate()
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const [text, setText] = useState('')
  const [debounced, setDebounced] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(text), 250)
    return () => clearTimeout(timer)
  }, [text])

  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [open])

  const { clients, patients, enabled } = useGlobalSearch(debounced, { clients: canClients, patients: canPatients })

  if (!canClients && !canPatients) return null

  const results: Result[] = [
    ...(patients.data ?? []).map((hit) => ({
      key: `p-${hit.id}`,
      to: `/pacientes?ficha=${hit.id}`,
      icon: 'pets' as const,
      title: hit.name,
      detail: [hit.code, hit.primary_owner?.full_name].filter(Boolean).join(' · '),
    })),
    ...(clients.data ?? []).map((hit) => ({
      key: `c-${hit.id}`,
      to: `/clientes?ficha=${hit.id}`,
      icon: 'person_add' as const,
      title: hit.full_name,
      detail: [`${hit.document_type.toUpperCase()} ${hit.document_number}`, hit.primary_phone].filter(Boolean).join(' · '),
    })),
  ]
  const loading = enabled && (clients.isFetching || patients.isFetching)
  const showPanel = open && text.trim().length >= 2
  const current = Math.min(active, Math.max(results.length - 1, 0))

  const choose = (result: Result) => {
    setOpen(false)
    setText('')
    setDebounced('')
    navigate(result.to)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setOpen(false)
    } else if (event.key === 'ArrowDown' && results.length > 0) {
      event.preventDefault()
      setOpen(true)
      setActive((current + 1) % results.length)
    } else if (event.key === 'ArrowUp' && results.length > 0) {
      event.preventDefault()
      setActive((current - 1 + results.length) % results.length)
    } else if (event.key === 'Enter' && showPanel && results[current]) {
      event.preventDefault()
      choose(results[current])
    }
  }

  return (
    <div ref={rootRef} className="relative flex w-full max-w-md items-center">
      <Icon name="search" className="pointer-events-none absolute left-3 text-[20px] text-on-surface-variant" />
      <input
        type="search"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label="Buscar paciente o cliente"
        placeholder="Buscar paciente o cliente…"
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className="min-h-[40px] w-full rounded-base border border-outline-variant bg-surface-container-low py-gutter-xs pl-10 pr-gutter-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:bg-surface-container-lowest focus:outline-none focus:ring-1 focus:ring-primary"
      />
      {showPanel && (
        <div
          id={listId}
          role="listbox"
          aria-label="Resultados"
          className="absolute left-0 top-full z-30 mt-gutter-xs w-full overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest shadow-lg"
        >
          {results.length === 0 ? (
            <p className="px-gutter-md py-gutter-md font-body text-body-md text-on-surface-variant">
              {loading ? <Spinner label="Buscando…" /> : 'No encontramos coincidencias.'}
            </p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {results.map((result, index) => (
                <li key={result.key} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={index === current}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(result)}
                    onMouseEnter={() => setActive(index)}
                    className={cn('flex w-full items-center gap-gutter-sm px-gutter-md py-gutter-sm text-left', index === current ? 'bg-surface-container-low' : '')}
                  >
                    <Icon name={result.icon} className="text-[20px] text-primary" />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-title text-title-md text-on-surface">{result.title}</span>
                      <span className="truncate font-label text-label-md text-on-surface-variant">{result.detail}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
