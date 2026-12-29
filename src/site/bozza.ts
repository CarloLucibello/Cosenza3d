import type { ReportKind } from './links.ts'

export type Attempt = { id: string; user: string | null; payload: string }
export type Draft = {
  query: string
  kind: ReportKind
  place: string
  description: string
  source: string
  attempt: Attempt | null
}

const storageKey = 'cosenza3d-bozza'

export function hasDraft() {
  try { return sessionStorage.getItem(storageKey) !== null } catch { return false }
}

export function saveDraft(draft: Draft) {
  sessionStorage.setItem(storageKey, JSON.stringify(draft))
}

export function takeDraft(): Draft | null {
  try {
    const saved = sessionStorage.getItem(storageKey)
    sessionStorage.removeItem(storageKey)
    return saved ? JSON.parse(saved) : null
  } catch {
    return null
  }
}
