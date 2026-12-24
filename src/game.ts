// The rules: every spin knocks out the movie it lands on; the last one left wins.

export type Movie = { id: string; title: string }
export type Game = { movies: Movie[]; out: string[] } // out: ids, in the order they were knocked out

export type List = { id: string; name: string }

/** The list the wheel started with, holding the movies below. */
export const FIRST_LIST: List = { id: 'l2026', name: 'Christmas 2026' }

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
]

export const newGame = (): Game => ({
  movies: TITLES.map((title, i) => ({ id: `m${i}`, title })),
  out: [],
})

export const remaining = (g: Game) => g.movies.filter((m) => !g.out.includes(m.id))

export const winner = (g: Game): Movie | null => {
  const left = remaining(g)
  return left.length === 1 && g.out.length > 0 ? left[0] : null
}

export const knockOut = (g: Game, id: string): Game =>
  remaining(g).length > 1 && remaining(g).some((m) => m.id === id) ? { ...g, out: [...g.out, id] } : g

export const undo = (g: Game): Game => ({ ...g, out: g.out.slice(0, -1) })

export const restart = (g: Game): Game => ({ ...g, out: [] })

const tidy = (text: string, longest: number) => text.trim().replace(/\s+/g, ' ').slice(0, longest)

/** A title fit for the list, or null if it is blank or already there (other than on the movie `id`). */
const cleanTitle = (g: Game, raw: string, id?: string) => {
  const title = tidy(raw, 60)
  return !title || g.movies.some((m) => m.id !== id && m.title.toLowerCase() === title.toLowerCase()) ? null : title
}

const newId = (kind: 'c' | 'l') => `${kind}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8).padEnd(6, '0')}`

export const addMovie = (g: Game, raw: string): Game => {
  const title = cleanTitle(g, raw)
  return title ? { ...g, movies: [...g.movies, { id: newId('c'), title }] } : g
}

export const renameMovie = (g: Game, id: string, raw: string): Game => {
  const title = cleanTitle(g, raw, id)
  return title ? { ...g, movies: g.movies.map((m) => (m.id === id ? { id, title } : m)) } : g
}

/** In the middle of a game, two movies must stay in play. */
export const canRemove = (g: Game, id: string) => !g.out.length || g.out.includes(id) || remaining(g).length > 2

export const removeMovie = (g: Game, id: string): Game =>
  canRemove(g, id) ? { movies: g.movies.filter((m) => m.id !== id), out: g.out.filter((o) => o !== id) } : g

/** Takes over the shared list, keeping the game in progress. */
export const applyShared = (g: Game, movies: Movie[]): Game => {
  const same = movies.length === g.movies.length && movies.every((m, i) => m.id === g.movies[i].id && m.title === g.movies[i].title)
  if (same) return g
  const out = g.out.filter((id) => movies.some((m) => m.id === id))
  return { movies, out: out.length < movies.length ? out : [] }
}

/** A name fit for a list, or null if it is blank or another list has it. */
export const cleanName = (lists: List[], raw: string, id?: string) => {
  const name = tidy(raw, 40)
  return !name || lists.some((l) => l.id !== id && l.name.toLowerCase() === name.toLowerCase()) ? null : name
}

export const newList = (name: string): List => ({ id: newId('l'), name })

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

const keyOf = (list: string) => `christmas-wheel-${list}`
const OLD_KEY = 'christmas-wheel-2026' // the first list's, from before lists had names
const LISTS_KEY = 'christmas-wheel-lists'
const PICKED_KEY = 'christmas-wheel-picked'
const CHEAT_KEY = 'christmas-wheel-cheat'

/** The movies and game this device last had for a list. */
export const load = (list: string): Game => {
  const first = list === FIRST_LIST.id
  const fresh = first ? newGame() : { movies: [], out: [] }
  try {
    const old = first ? localStorage.getItem(OLD_KEY) : null
    const g = JSON.parse(localStorage.getItem(keyOf(list)) ?? old ?? '') as Game
    const ok =
      Array.isArray(g.movies) &&
      g.movies.every((m) => typeof m?.id === 'string' && typeof m?.title === 'string') &&
      Array.isArray(g.out) &&
      (!g.out.length || remaining(g).length > 0)
    return ok ? { movies: g.movies, out: g.out } : fresh
  } catch {
    return fresh
  }
}

/** The lists this device knows of, oldest first. */
export const loadLists = (): List[] => {
  try {
    const lists = JSON.parse(localStorage.getItem(LISTS_KEY) ?? '') as List[]
    const ok = Array.isArray(lists) && lists.length > 0 && lists.every((l) => typeof l?.id === 'string' && typeof l?.name === 'string')
    return ok ? lists : [FIRST_LIST]
  } catch {
    return [FIRST_LIST]
  }
}

export const saveLists = (lists: List[]) => {
  try {
    localStorage.setItem(LISTS_KEY, JSON.stringify(lists))
  } catch {
    // Private mode: nothing to remember.
  }
}

/** The id of the list last picked or played on this device. */
export const loadPicked = () => {
  try {
    return localStorage.getItem(PICKED_KEY)
  } catch {
    return null
  }
}

export const savePicked = (list: string) => {
  try {
    localStorage.setItem(PICKED_KEY, list)
  } catch {
    // Private mode: nothing to remember.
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

export const save = (list: string, g: Game) => {
  try {
    localStorage.setItem(keyOf(list), JSON.stringify(g))
  } catch {
    // Private mode: the game still works, it just isn't remembered.
  }
}
