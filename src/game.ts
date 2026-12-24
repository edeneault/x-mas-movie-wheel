// The rules: every spin knocks out the movie it lands on; the last one left wins.

export type Movie = { id: string; title: string }
export type Game = { movies: Movie[]; out: string[] } // out: ids, in the order they were knocked out

/** The first year with a wheel. Its list starts from these; later years start empty. */
export const FIRST_YEAR = 2026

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

/** A title fit for the list, or null if it is blank or already there (other than on the movie `id`). */
const cleanTitle = (g: Game, raw: string, id?: string) => {
  const title = raw.trim().replace(/\s+/g, ' ').slice(0, 60)
  return !title || g.movies.some((m) => m.id !== id && m.title.toLowerCase() === title.toLowerCase()) ? null : title
}

const newId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8).padEnd(6, '0')}`

export const addMovie = (g: Game, raw: string): Game => {
  const title = cleanTitle(g, raw)
  return title ? { ...g, movies: [...g.movies, { id: newId(), title }] } : g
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

/**
 * The first year's list, from how it was stored before there was one per year: only the movies people
 * added, and the ids of the original ones they removed.
 */
export const firstList = (old: { id: string; title?: unknown; at?: unknown; removed?: unknown }[]) => {
  const originals = newGame().movies.filter((m) => !old.some((o) => o.id === m.id && o.removed === true))
  const added = old.flatMap(({ id, title, at }) => (typeof title === 'string' ? [{ id, title, at: Number(at) || 0 }] : []))
  const titles = new Set<string>()
  return [...originals.map((m, i) => ({ ...m, at: i })), ...added.sort((a, b) => a.at - b.at)].filter((m) => {
    const key = m.title.toLowerCase()
    return !titles.has(key) && titles.add(key)
  })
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

const OLD_KEY = 'christmas-wheel-v1' // from before there was a list per year
const keyOf = (year: number) => `christmas-wheel-${year}`
const YEARS_KEY = 'christmas-wheel-years'
const CHEAT_KEY = 'christmas-wheel-cheat'

/** The list and game this device last had for a year. */
export const load = (year: number): Game => {
  const fresh = year === FIRST_YEAR ? newGame() : { movies: [], out: [] }
  try {
    const old = year === FIRST_YEAR ? localStorage.getItem(OLD_KEY) : null
    const g = JSON.parse(localStorage.getItem(keyOf(year)) ?? old ?? '') as Game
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

/** The years this device knows to have a list, oldest first. */
export const loadYears = (): number[] => {
  try {
    const years = JSON.parse(localStorage.getItem(YEARS_KEY) ?? '')
    return Array.isArray(years) && years.length && years.every(Number.isInteger) ? years : [FIRST_YEAR]
  } catch {
    return [FIRST_YEAR]
  }
}

export const saveYears = (years: number[]) => {
  try {
    localStorage.setItem(YEARS_KEY, JSON.stringify(years))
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

export const save = (year: number, g: Game) => {
  try {
    localStorage.setItem(keyOf(year), JSON.stringify(g))
  } catch {
    // Private mode: the game still works, it just isn't remembered.
  }
}
