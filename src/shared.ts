// The movie lists everyone shares, in Firestore: years/2026/movies/{id}, one list per year.
// Knocked-out movies and cheat mode are never shared.
import type { Firestore } from 'firebase/firestore'
import { FIRST_YEAR, firstList, type Movie } from './game'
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

/** Fills the first year from the list as it was stored before there was one per year. */
const moveFirstYear = async (fs: typeof import('firebase/firestore'), db: Firestore) => {
  const old = await fs.getDocsFromServer(fs.collection(db, 'movies'))
  const batch = fs.writeBatch(db)
  // The rules refuse a second creation, and with it the whole batch, so this can only happen once.
  batch.set(fs.doc(db, 'years', String(FIRST_YEAR)), { at: Date.now() })
  for (const { id, title, at } of firstList(old.docs.map((d) => ({ id: d.id, ...d.data() }))))
    batch.set(fs.doc(db, 'years', String(FIRST_YEAR), 'movies', id), { title, at })
  await batch.commit()
}

/** Connects to the database. The page works without it. */
export const connect = async () => {
  const { fs, db } = await open()
  const movies = (year: number) => fs.collection(db, 'years', String(year), 'movies')

  return {
    /** Calls onYears with the years that have a list, now and at every change. */
    watchYears: (onYears: (years: number[]) => void) =>
      fs.onSnapshot(
        fs.collection(db, 'years'),
        { includeMetadataChanges: true },
        (snapshot) => {
          if (snapshot.metadata.fromCache) return
          if (snapshot.empty) moveFirstYear(fs, db).catch(warn)
          else onYears(snapshot.docs.map((d) => Number(d.id)).sort())
        },
        warn,
      ),

    /** Calls onMovies with a year's list, now and at every change. */
    watchMovies: (year: number, onMovies: (movies: Movie[]) => void) => {
      let reached = false
      return fs.onSnapshot(
        fs.query(movies(year), fs.orderBy('at'), fs.limit(200)),
        { includeMetadataChanges: true },
        (snapshot) => {
          // Until the server has answered, the list this page saved is the better one.
          reached ||= !snapshot.metadata.fromCache
          if (reached) onMovies(snapshot.docs.map((d) => ({ id: d.id, title: String(d.data().title) })))
        },
        warn,
      )
    },

    startYear: (year: number) => void fs.setDoc(fs.doc(db, 'years', String(year)), { at: Date.now() }).catch(warn),
    add: (year: number, { id, title }: Movie) => void fs.setDoc(fs.doc(movies(year), id), { title, at: Date.now() }).catch(warn),
    rename: (year: number, id: string, title: string) => void fs.updateDoc(fs.doc(movies(year), id), { title }).catch(warn),
    remove: (year: number, ids: string[]) => {
      const batch = fs.writeBatch(db)
      ids.forEach((id) => batch.delete(fs.doc(movies(year), id)))
      void batch.commit().catch(warn)
    },
  }
}
