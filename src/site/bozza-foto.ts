import type { PreparedPhoto } from './foto.ts'

type Draft = { id: string; owner: string | null; started: number | null }
type SavedDraft<D> = { expires: number; draft: D }
type SavedShot = { id: string; photo: PreparedPhoto }

const database = 'cosenza3d-serie'
const storageKey = 'cosenza3d-bozza-serie'
const week = 7 * 86_400_000
const lockName = (id: string) => 'cosenza3d-bozza-' + id

// A live shot is a single file: `review` mirrors `original` in memory and is not stored again.
function slim({ id, photo }: SavedShot): SavedShot {
  if (photo.review !== photo.original) return { id, photo }
  const { review, ...rest } = photo
  return { id, photo: rest as PreparedPhoto }
}
const whole = ({ photo }: SavedShot): PreparedPhoto => ({ ...photo, review: photo.review ?? photo.original })

function draftId() {
  try { return sessionStorage.getItem(storageKey) } catch { return null }
}

function shotKeys(id: string) {
  return IDBKeyRange.bound([id, ''], [id, '\uffff'])
}

// A draft is held for as long as its page lives, so that no other tab takes it. Without Web Locks nothing is held.
// The draft of a page that is just being replaced, by a reload or a login, is released a moment late: `wait` for it.
const held = new Set<string>()
function claim(id: string, wait = 0) {
  if (!navigator.locks || held.has(id)) return Promise.resolve(true)
  return new Promise<boolean>(resolve => {
    const options = wait ? { signal: AbortSignal.timeout(wait) } : { ifAvailable: true }
    navigator.locks.request(lockName(id), options, lock => {
      if (lock) held.add(id)
      resolve(!!lock)
      return lock ? new Promise<void>(() => {}) : undefined
    }).catch(() => resolve(false))
  })
}

async function lockedNames() {
  const state = await navigator.locks?.query().catch(() => undefined)
  return new Set(state?.held?.map(lock => lock.name))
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

export function photoDraftStore<D extends Draft>() {
  type Row = SavedDraft<D>
  const live = (rows: Row[]) => rows.filter(row => row.expires > Date.now())

  function hasDraft() { return draftId() !== null }

  function all() {
    return transaction(drafts => {
      const request: IDBRequest<Row[]> = drafts.getAll()
      return () => live(request.result)
    })
  }

  // The account's drafts, then the newest without an owner. Those of other accounts stay hidden.
  function resumable(rows: Row[], owner?: string) {
    const visible = rows.filter(row => !row.draft.owner || row.draft.owner === owner)
    const owned = visible.filter(row => row.draft.owner).sort((a, b) =>
      Number(b.draft.started !== null) - Number(a.draft.started !== null) || b.expires - a.expires)
    return [...owned, ...visible.filter(row => !row.draft.owner).sort((a, b) => b.expires - a.expires)]
  }

  async function hasAny(owner?: string) {
    const [rows, busy] = await Promise.all([all(), lockedNames()])
    return resumable(rows, owner).some(row => !busy.has(lockName(row.draft.id)))
  }

  async function read(owner?: string, matches: (draft: D) => boolean = () => true) {
    // The forms removed from the site would otherwise leave their photos in the browser for ever.
    for (const name of ['cosenza3d', 'cosenza3d-rilievi']) indexedDB.deleteDatabase(name)
    const rows = (await all()).filter(row => matches(row.draft))
    const id = draftId()
    // The draft of this tab comes first and, with another owner, stays locked.
    const own = rows.find(row => row.draft.id === id)
    let selected: Row | undefined
    for (const row of [...own ? [own] : [], ...resumable(rows, owner).filter(row => row !== own)]) {
      if (await claim(row.draft.id, row === own ? 1500 : 0)) { selected = row; break }
    }
    const restored = selected && await transaction((_, shots) => {
      const draft = selected!.draft
      const images: IDBRequest<SavedShot[]> | undefined = !draft.owner || draft.owner === owner
        ? shots.getAll(shotKeys(draft.id)) : undefined
      return () => ({ draft, photos: new Map(images?.result.map(shot => [shot.id, whole(shot)]) ?? []) })
    })
    if (restored) sessionStorage.setItem(storageKey, restored.draft.id)
    else if (id) sessionStorage.removeItem(storageKey)
    return restored ?? null
  }

  async function save(draft: D, image?: SavedShot | string) {
    await claim(draft.id)
    sessionStorage.setItem(storageKey, draft.id)
    await transaction((drafts, shots) => {
      const expires = (draft.started ?? Date.now()) + week
      drafts.put({ expires, draft } satisfies Row, draft.id)
      if (typeof image === 'string') shots.delete([draft.id, image])
      else if (image) shots.put(slim(image), [draft.id, image.id])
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

  return { hasDraft, hasAny, read, save, discard }
}
