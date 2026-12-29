import { escapeHtml } from '../../shared/print'
import type { PatientDocument } from './api'

const when = (iso: string) => new Date(iso).toLocaleString('es-PE', { dateStyle: 'long', timeStyle: 'short' })

/** Hoja imprimible del documento tal como se emitió, con su firma (si la tiene) y su huella. */
export function buildDocumentHtml(document: PatientDocument): string {
  const signature = document.signature
  const stamp = document.status === 'void' ? '<p class="stamp">ANULADO</p>' : document.status === 'superseded' ? '<p class="stamp">SUSTITUIDO</p>' : document.status === 'draft' ? '<p class="stamp">BORRADOR</p>' : ''
  const signed = signature
    ? `<div class="sign">${signature.image ? `<img src="${escapeHtml(signature.image)}" alt="Firma">` : ''}<p>${escapeHtml(signature.signer_name)} · ${escapeHtml(signature.signer_document)}</p><p class="small">Firma simple en pantalla, ${escapeHtml(when(signature.signed_at))}. No es una firma digital.</p></div>`
    : document.requires_signature
      ? '<div class="sign"><p class="line">Firma del tutor</p></div>'
      : ''

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(document.title)}</title><style>
    body{font-family:sans-serif;margin:18mm;color:#111;font-size:12pt}h1{font-size:16pt;margin:0 0 4px}.body{white-space:pre-wrap;margin-top:16px;line-height:1.5}
    .small{font-size:8.5pt;color:#555}.stamp{border:2px solid #b00;color:#b00;display:inline-block;padding:2px 10px;font-weight:bold}
    .sign{margin-top:40px}.sign img{max-height:90px}.line{border-top:1px solid #111;width:260px;padding-top:4px}
  </style></head><body>
    <h1>${escapeHtml(document.title)}</h1>
    <p class="small">${escapeHtml(document.code ?? 'Sin número')}${document.issued_at ? ` · emitido el ${escapeHtml(when(document.issued_at))}` : ''}</p>
    ${stamp}
    <div class="body">${escapeHtml(document.body)}</div>
    ${signed}
    ${document.content_hash ? `<p class="small">SHA-256: ${escapeHtml(document.content_hash)}</p>` : ''}
  </body></html>`
}
