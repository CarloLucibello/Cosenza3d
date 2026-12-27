import type { PhotoDraft } from './allegato.ts'
import type { ReportKind } from './links.ts'

export type Attempt = { id: string; user: string | null; payload: string }
export type Draft = {
  query: string
  kind: ReportKind
  place: string
  description: string
  source: string
  photo: PhotoDraft | null
  attempt: Attempt | null
}

const storageKey = 'cosenza3d-bozza'
const day = 86_400_000
type SavedDraft = { expires: number; draft: Draft }

function draftId() {
  try { return sessionStorage.getItem(storageKey) } catch { return null }
}

export function hasDraft() { return draftId() !== null }

async function transaction<T>(operation: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('cosenza3d', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('bozze').createIndex('scadenza', 'expires')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('bozze', 'readwrite')
      const store = tx.objectStore('bozze')
      const expired = store.index('scadenza').openKeyCursor(IDBKeyRange.upperBound(Date.now()))
      expired.onsuccess = () => {
        const cursor = expired.result
        if (cursor) {
          store.delete(cursor.primaryKey)
          cursor.continue()
        }
      }
      const request = operation(store)
      tx.oncomplete = () => resolve(request.result)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export async function saveDraft(draft: Draft) {
  const id = draftId() ?? crypto.randomUUID()
  sessionStorage.setItem(storageKey, id)
  await transaction(store => store.put({ expires: Date.now() + day, draft } satisfies SavedDraft, id))
}

export async function takeDraft() {
  const id = draftId()
  if (!id) return null
  const saved: SavedDraft | undefined = await transaction(store => {
    const request = store.get(id)
    store.delete(id)
    return request
  })
  sessionStorage.removeItem(storageKey)
  return saved && saved.expires > Date.now() ? saved.draft : null
}
