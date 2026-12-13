import { PACK_BY_ID, answer, packForFile } from '../shared/packs'
import { fileKind, validateContact, validateEmail, validateLogin, validateSignup, validateUpload, validateQuestion } from '../shared/validate'
import type { Doc } from './library'

/*
  The Worker's routes, answered in the browser. A static build (GitHub Pages)
  has no server, so `postJson` calls this instead of the network. Same input,
  same answers, same rules as src/worker/index.ts, because both import
  src/shared.
*/

export type Local = { ok: true; data: Record<string, unknown> } | { ok: false; error: string; errors?: Record<string, string> }

const FIELDS = 'Check the highlighted fields.'
const text = (v: unknown) => (typeof v === 'string' ? v : '')

export function localPost(url: string, payload: unknown): Local | null {
  const b = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>

  switch (url) {
    case '/api/upload': {
      const error = validateUpload(b)
      if (error) return { ok: false, error }
      const name = text(b.name).trim()
      const pack = packForFile(name)
      const document: Doc = {
        id: crypto.randomUUID(),
        name,
        kind: fileKind(name),
        size: Number(b.size),
        packId: pack.id,
        addedAt: new Date().toISOString(),
      }
      return { ok: true, data: { ok: true, document } }
    }

    case '/api/chat': {
      const pack = PACK_BY_ID[text(b.packId)]
      if (!pack) return { ok: false, error: 'That document is no longer in your library.' }
      const error = validateQuestion(b.message)
      if (error) return { ok: false, error }
      return { ok: true, data: { ok: true, reply: answer(pack, text(b.message)) } }
    }

    case '/api/signup': {
      const errors = validateSignup(b)
      if (Object.keys(errors).length) return { ok: false, error: FIELDS, errors }
      return { ok: true, data: { ok: true, user: { name: text(b.name).trim(), email: text(b.email).trim().toLowerCase(), level: b.level } } }
    }

    case '/api/login': {
      const errors = validateLogin(b)
      if (Object.keys(errors).length) return { ok: false, error: FIELDS, errors }
      const email = text(b.email).trim().toLowerCase()
      const name = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())
      return { ok: true, data: { ok: true, user: { name, email, level: 'University' } } }
    }

    case '/api/subscribe': {
      const error = validateEmail(b.email)
      if (error) return { ok: false, error, errors: { email: error } }
      return { ok: true, data: { ok: true } }
    }

    case '/api/contact': {
      const errors = validateContact(b)
      if (Object.keys(errors).length) return { ok: false, error: FIELDS, errors }
      return { ok: true, data: { ok: true } }
    }

    default:
      return null
  }
}
