// The movie lists everyone shares, in Firestore: lists/{id} holds a name, lists/{id}/movies its movies.
// Knocked-out movies and cheat mode are never shared.
import type { Firestore } from 'firebase/firestore'
import { FIRST_LIST, newGame, type List, type Movie } from './game'
import { firebaseConfig } from './firebase-config'

export const canShare = firebaseConfig !== null

export type Shared = Awaited<ReturnType<typeof connect>>

const warn = (e: unknown) => console.warn('Shared list:', e)

// Loaded after the page, so the wheel never waits for it.
const open = async () => {
  const [{ initializeApp }, fs] = await Promise.all([import('firebase/app'), import('firebase/firestore')])
  // Changes made offline are kept in the browser and sent once the database can be reached.
  const db = fs.initializeFirestore(initializeApp(firebaseConfig!), {
    localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
  })
  const emulator = import.meta.env.VITE_FIRESTORE_EMULATOR
  if (emulator) fs.connectFirestoreEmulator(db, '127.0.0.1', Number(emulator))
  return { fs, db }
}

/** Makes the first list, from the 2026 list as it was stored before lists had names. */
const makeFirstList = async (fs: typeof import('firebase/firestore'), db: Firestore) => {
  const old = await fs.getDocsFromServer(fs.collection(db, 'years', '2026', 'movies'))
  const movies = old.empty
    ? newGame().movies.map(({ id, title }, at) => ({ id, title, at }))
    : old.docs.map((d) => ({ id: d.id, title: String(d.data().title), at: Number(d.data().at) }))
  const list = fs.doc(db, 'lists', FIRST_LIST.id)
  // A transaction, so that two devices opening the page at once make it only once.
  await fs.runTransaction(db, async (t) => {
    if ((await t.get(list)).exists()) return
    t.set(list, { name: FIRST_LIST.name, at: Date.now() })
    movies.forEach(({ id, title, at }) => t.set(fs.doc(list, 'movies', id), { title, at }))
  })
}

/** Connects to the database. The page works without it. */
export const connect = async () => {
  const { fs, db } = await open()
  const listDoc = (list: string) => fs.doc(db, 'lists', list)
  const movies = (list: string) => fs.collection(db, 'lists', list, 'movies')

  return {
    /** Calls onLists with every list, oldest first, now and at every change. */
    watchLists: (onLists: (lists: List[]) => void) => {
      let reached = false
      return fs.onSnapshot(
        fs.query(fs.collection(db, 'lists'), fs.orderBy('at'), fs.limit(100)),
        { includeMetadataChanges: true },
        (snapshot) => {
          reached ||= !snapshot.metadata.fromCache
          if (!reached) return
          if (snapshot.empty) makeFirstList(fs, db).catch(warn)
          else onLists(snapshot.docs.map((d) => ({ id: d.id, name: String(d.data().name) })))
        },
        warn,
      )
    },

    /** Calls onMovies with a list's movies, now and at every change. */
    watchMovies: (list: string, onMovies: (movies: Movie[]) => void) => {
      let reached = false
      return fs.onSnapshot(
        fs.query(movies(list), fs.orderBy('at'), fs.limit(200)),
        { includeMetadataChanges: true },
        (snapshot) => {
          // Until the server has answered, the list this page saved is the better one.
          reached ||= !snapshot.metadata.fromCache
          if (reached) onMovies(snapshot.docs.map((d) => ({ id: d.id, title: String(d.data().title) })))
        },
        warn,
      )
    },

    createList: ({ id, name }: List, copied: Movie[]) => {
      const batch = fs.writeBatch(db)
      batch.set(listDoc(id), { name, at: Date.now() })
      copied.forEach((m, at) => batch.set(fs.doc(movies(id), m.id), { title: m.title, at }))
      void batch.commit().catch(warn)
    },
    renameList: (list: string, name: string) => void fs.updateDoc(listDoc(list), { name }).catch(warn),
    deleteList: (list: string, ids: string[]) => {
      const batch = fs.writeBatch(db)
      ids.forEach((id) => batch.delete(fs.doc(movies(list), id)))
      batch.delete(listDoc(list))
      void batch.commit().catch(warn)
    },

    add: (list: string, { id, title }: Movie) => void fs.setDoc(fs.doc(movies(list), id), { title, at: Date.now() }).catch(warn),
    rename: (list: string, id: string, title: string) => void fs.updateDoc(fs.doc(movies(list), id), { title }).catch(warn),
    remove: (list: string, ids: string[]) => {
      const batch = fs.writeBatch(db)
      ids.forEach((id) => batch.delete(fs.doc(movies(list), id)))
      void batch.commit().catch(warn)
    },
  }
}
