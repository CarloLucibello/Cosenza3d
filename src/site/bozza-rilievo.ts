import type { PreparedPhoto } from './foto.ts'

type Role = 'rilievo' | 'verifica'
export type SurveyDraft = {
  id: string
  reference: string | null
  place: string
  description: string
  credit: string
  terms: string
  measures: string
  gaps: string
  coverage: string[]
  consent: boolean
  shots: { id: string; role: Role }[]
  received: string[]
  code: string | null
  owner: string | null
  started: number | null
}

export function photoDraftStore<Draft extends Pick<SurveyDraft, 'id' | 'owner' | 'started'>>(database: string, storageKey: string) {
  type SavedDraft = { expires: number; draft: Draft }
  type SavedShot = { id: string; photo: PreparedPhoto }
  const week = 7 * 86_400_000

  function draftId() {
    try { return sessionStorage.getItem(storageKey) } catch { return null }
  }

  function hasDraft() { return draftId() !== null }

  function shotKeys(id: string) {
    return IDBKeyRange.bound([id, ''], [id, '\uffff'])
  }

  async function transaction<T>(operation: (drafts: IDBObjectStore, shots: IDBObjectStore) => () => T) {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(database, 2)
      request.onupgradeneeded = event => {
        if (event.oldVersion === 0) {
          request.result.createObjectStore('bozze').createIndex('scadenza', 'expires')
          request.result.createObjectStore('scatti')
        }
        request.transaction!.objectStore('bozze').createIndex('proprietario', 'draft.owner')
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction(['bozze', 'scatti'], 'readwrite')
        const drafts = tx.objectStore('bozze')
        const shots = tx.objectStore('scatti')
        const expired = drafts.index('scadenza').openKeyCursor(IDBKeyRange.upperBound(Date.now()))
        expired.onsuccess = () => {
          const cursor = expired.result
          if (!cursor) return
          const id = String(cursor.primaryKey)
          drafts.delete(id)
          shots.delete(shotKeys(id))
          cursor.continue()
        }
        const result = operation(drafts, shots)
        tx.oncomplete = () => resolve(result())
        tx.onabort = () => reject(tx.error)
      })
    } finally {
      db.close()
    }
  }

  async function hasOwned(owner: string) {
    return transaction(drafts => {
      const request: IDBRequest<SavedDraft[]> = drafts.index('proprietario').getAll(owner)
      return () => request.result.some(row => row.expires > Date.now())
    })
  }

  async function read(owner?: string) {
    const id = draftId()
    const restored = await transaction((drafts, shots) => {
      let selected: Draft | undefined
      let images: IDBRequest<SavedShot[]> | undefined
      function select(row: SavedDraft) {
        selected = row.draft
        if (!selected.owner || selected.owner === owner) images = shots.getAll(shotKeys(selected.id))
      }
      function findForAccount() {
        if (!owner) return
        const request: IDBRequest<SavedDraft[]> = drafts.index('proprietario').getAll(owner)
        request.onsuccess = () => {
          const owned = request.result.filter(row => row.expires > Date.now())
            .sort((a, b) => Number(b.draft.started !== null) - Number(a.draft.started !== null) || b.expires - a.expires)
          if (owned.length) select(owned[0])
        }
      }
      if (id) {
        const request: IDBRequest<SavedDraft | undefined> = drafts.get(id)
        request.onsuccess = () => {
          const saved = request.result
          if (saved && saved.expires > Date.now()) select(saved)
          else findForAccount()
        }
      } else findForAccount()
      return () => selected
        ? { draft: selected, photos: new Map(images?.result.map(shot => [shot.id, shot.photo]) ?? []) }
        : null
    })
    if (restored) sessionStorage.setItem(storageKey, restored.draft.id)
    else if (id) sessionStorage.removeItem(storageKey)
    return restored
  }

  async function save(draft: Draft, image?: SavedShot | string) {
    sessionStorage.setItem(storageKey, draft.id)
    await transaction((drafts, shots) => {
      const expires = (draft.started ?? Date.now()) + week
      drafts.put({ expires, draft } satisfies SavedDraft, draft.id)
      if (typeof image === 'string') shots.delete([draft.id, image])
      else if (image) shots.put(image, [draft.id, image.id])
      return () => undefined
    })
  }

  async function discard(id: string) {
    await transaction((drafts, shots) => {
      drafts.delete(id)
      shots.delete(shotKeys(id))
      return () => undefined
    })
    if (draftId() === id) sessionStorage.removeItem(storageKey)
  }

  return { hasDraft, hasOwned, read, save, discard }
}

export const {
  hasDraft: hasSurveyDraft, hasOwned: hasOwnedSurveyDraft, read: readSurveyDraft,
  save: saveSurveyDraft, discard: discardSurveyDraft,
} = photoDraftStore<SurveyDraft>('cosenza3d-rilievi', 'cosenza3d-bozza-rilievo')
