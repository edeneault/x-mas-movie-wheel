// The movie list everyone shares, in Firestore: one document per added movie, and one per original
// movie that was removed. Knocked-out movies and cheat mode are never shared.
import type { Movie, SharedList } from './game'
import { firebaseConfig } from './firebase-config'

export type Shared = {
  add: (movie: Movie) => void
  remove: (id: string) => void
  restore: () => void
}

export const canShare = firebaseConfig !== null

/** Connects and calls onList with every change from any device. The page works without it. */
export const connect = async (onList: (list: SharedList) => void): Promise<Shared> => {
  // Loaded after the page, so the wheel never waits for it.
  const [{ initializeApp }, fs] = await Promise.all([import('firebase/app'), import('firebase/firestore')])
  const db = fs.getFirestore(initializeApp(firebaseConfig!))
  const emulator = import.meta.env.VITE_FIRESTORE_EMULATOR
  if (emulator) fs.connectFirestoreEmulator(db, '127.0.0.1', Number(emulator))

  const movies = fs.collection(db, 'movies')
  const warn = (e: unknown) => console.warn('Shared list:', e)
  let ids: string[] = []

  fs.onSnapshot(
    fs.query(movies, fs.limit(100)),
    { includeMetadataChanges: true },
    (snapshot) => {
      if (snapshot.metadata.fromCache) return // not from the server: the list saved on this device is better
      ids = snapshot.docs.map((d) => d.id)
      const list: SharedList = { added: [], removed: [] }
      const dated: (Movie & { at: number })[] = []
      for (const d of snapshot.docs) {
        const { title, at, removed } = d.data()
        if (removed === true) list.removed.push(d.id)
        else if (typeof title === 'string' && title.trim()) dated.push({ id: d.id, title: title.trim().slice(0, 60), at: Number(at) || 0 })
      }
      list.added = dated.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)).map(({ id, title }) => ({ id, title }))
      onList(list)
    },
    warn,
  )

  return {
    add: ({ id, title }) => void fs.setDoc(fs.doc(movies, id), { title, at: Date.now() }).catch(warn),
    remove: (id) =>
      void (id.startsWith('m') ? fs.setDoc(fs.doc(movies, id), { removed: true }) : fs.deleteDoc(fs.doc(movies, id))).catch(warn),
    restore: () => {
      const batch = fs.writeBatch(db)
      ids.forEach((id) => batch.delete(fs.doc(movies, id)))
      void batch.commit().catch(warn)
    },
  }
}
