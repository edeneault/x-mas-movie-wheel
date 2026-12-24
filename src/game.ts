// The rules: every spin knocks out the movie it lands on; the last one left wins.

export type Movie = { id: string; title: string }
export type Game = { movies: Movie[]; out: string[] } // out: ids, in the order they were knocked out

const TITLES = [
  'The Grinch',
  'Home Alone',
  'Die Hard',
  'The Holiday',
  'Scrooged',
  'Guardians of the Galaxy Holiday Special',
  'The Santa Clause',
  'Christmas Vacation',
  'White Chicks',
  'Elf',
  'The Christmas Chronicles',
  'Klaus',
  'Miracle on 34th Street',
  'The Polar Express',
  'Prancer',
  'Christmas at the Cabin',
] // add new ones at the end: ids and saved lists go by position

export const newGame = (): Game => ({
  movies: TITLES.map((title, i) => ({ id: `m${i}`, title })),
  out: [],
})

export const remaining = (g: Game) => g.movies.filter((m) => !g.out.includes(m.id))

export const winner = (g: Game): Movie | null => {
  const left = remaining(g)
  return left.length === 1 ? left[0] : null
}

export const knockOut = (g: Game, id: string): Game =>
  remaining(g).length > 1 && remaining(g).some((m) => m.id === id) ? { ...g, out: [...g.out, id] } : g

export const undo = (g: Game): Game => ({ ...g, out: g.out.slice(0, -1) })

export const restart = (g: Game): Game => ({ ...g, out: [] })

export const addMovie = (g: Game, raw: string): Game => {
  const title = raw.trim().replace(/\s+/g, ' ').slice(0, 60)
  if (!title || g.movies.some((m) => m.title.toLowerCase() === title.toLowerCase())) return g
  return { ...g, movies: [...g.movies, { id: `c${Date.now()}`, title }] }
}

export const removeMovie = (g: Game, id: string): Game =>
  remaining(g).length > 2 || g.out.includes(id)
    ? { movies: g.movies.filter((m) => m.id !== id), out: g.out.filter((o) => o !== id) }
    : g

/** Gives a list saved when there were only `known` original movies the ones added to the originals since. */
export const addNewOriginals = (g: Game, known: number): Game => {
  const fresh = newGame().movies.slice(known).filter((n) => !g.movies.some((m) => m.title.toLowerCase() === n.title.toLowerCase()))
  if (!fresh.length) return g
  // A finished game keeps its winner; the new movies join at the next start over.
  const out = winner(g) ? [...fresh.map((m) => m.id), ...g.out] : g.out
  return { movies: [...g.movies, ...fresh], out }
}

/** Uniform in [0, 1), from the browser's cryptographic generator. */
export const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32

const titled = (start: string) => (m: Movie) => m.title.toLowerCase().startsWith(start)
const isLoser = titled('white chicks')
const isChampion = titled('guardians of the galaxy')

/**
 * The movie the next spin lands on. A fair draw, unless cheating: then White Chicks goes out first,
 * and Guardians of the Galaxy is never picked, so it wins.
 */
export const pickNext = (g: Game, cheat: boolean, r = random()): Movie => {
  const left = remaining(g)
  const loser = cheat && left.find(isLoser)
  if (loser) return loser
  const pool = cheat ? left.filter((m) => !isChampion(m)) : left
  return pool[Math.floor(r * pool.length)]
}

const mod = (a: number, n: number) => ((a % n) + n) % n

/** Which of n equal slices sits under the pointer (3 o'clock) once the wheel has turned by `angle`. */
export const sliceAt = (angle: number, n: number) => Math.floor(mod(-angle, 360) / (360 / n)) % n

/** The angle to turn to so that slice `index` stops under the pointer, at least `turns` turns on. */
export const targetAngle = (from: number, index: number, n: number, turns: number, r = random()) => {
  const slice = 360 / n
  const spot = (index + 0.12 + 0.76 * r) * slice // clear of the edges, so no landing is disputed
  return from + turns * 360 + mod(-spot - from, 360)
}

const KEY = 'christmas-wheel-v1'
const CHEAT_KEY = 'christmas-wheel-cheat'

export const load = (): Game => {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) ?? '') as Game & { originals?: number }
    const ok =
      Array.isArray(g.movies) &&
      g.movies.length > 1 &&
      g.movies.every((m) => typeof m?.id === 'string' && typeof m?.title === 'string') &&
      Array.isArray(g.out) &&
      remaining(g).length > 0
    // Lists saved before `originals` was recorded had 15.
    return ok ? addNewOriginals({ movies: g.movies, out: g.out }, g.originals ?? 15) : newGame()
  } catch {
    return newGame()
  }
}

export const loadCheat = () => {
  try {
    return localStorage.getItem(CHEAT_KEY) === '1'
  } catch {
    return false
  }
}

export const saveCheat = (on: boolean) => {
  try {
    if (on) localStorage.setItem(CHEAT_KEY, '1')
    else localStorage.removeItem(CHEAT_KEY)
  } catch {
    // Private mode: it lasts until the page is closed.
  }
}

export const save = (g: Game) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...g, originals: TITLES.length }))
  } catch {
    // Private mode: the game still works, it just isn't remembered.
  }
}
