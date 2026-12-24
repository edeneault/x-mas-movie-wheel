import { expect, test } from 'vitest'
import { addMovie, addNewOriginals, applyShared, knockOut, newGame, pickNext, remaining, removeMovie, sliceAt, targetAngle, undo, unshared, winner } from './game'

test('starts with the 16 movies', () => {
  expect(remaining(newGame())).toHaveLength(16)
})

test('a target angle always stops on the chosen slice, moving forward', () => {
  for (let n = 2; n <= 20; n++)
    for (let i = 0; i < n; i++)
      for (const r of [0, 0.5, 0.9999])
        for (const from of [0, 123.4, 9876.5]) {
          const to = targetAngle(from, i, n, 5, r)
          expect(sliceAt(to, n)).toBe(i)
          expect(to - from).toBeGreaterThanOrEqual(5 * 360)
        }
})

test('15 spins leave one winner, and no movie goes out twice', () => {
  let g = newGame()
  for (let spin = 0; spin < 15; spin++) {
    expect(winner(g)).toBeNull()
    g = knockOut(g, remaining(g)[spin % remaining(g).length].id)
  }
  expect(new Set(g.out).size).toBe(15)
  expect(winner(g)).not.toBeNull()
  expect(knockOut(g, winner(g)!.id)).toBe(g)
})

test('undo brings the last movie back', () => {
  const g = newGame()
  expect(undo(knockOut(g, 'm3'))).toEqual(g)
})

test('adding ignores blanks and duplicates; removing keeps two in play', () => {
  const g = newGame()
  expect(addMovie(g, '  ')).toBe(g)
  expect(addMovie(g, 'elf')).toBe(g)
  expect(remaining(addMovie(g, 'Gremlins'))).toHaveLength(17)
  let h = g
  for (const m of g.movies) h = removeMovie(h, m.id)
  expect(remaining(h)).toHaveLength(2)
})

test('cheat mode always picks White Chicks while it is in', () => {
  const g = newGame()
  for (const r of [0, 0.3, 0.999]) expect(pickNext(g, true, r).title).toBe('White Chicks')
  const after = knockOut(g, pickNext(g, true).id)
  expect(pickNext(after, true, 0).title).toBe('The Grinch')
  expect(pickNext(after, true, 0.999).title).toBe('Christmas at the Cabin')
  expect(pickNext(undo(after), true, 0).title).toBe('White Chicks')
  expect(pickNext(g, false, 0).title).toBe('The Grinch')
})

test('with cheat mode on, Guardians of the Galaxy wins every game', () => {
  for (let game = 0; game < 300; game++) {
    let g = newGame()
    while (!winner(g)) g = knockOut(g, pickNext(g, true).id)
    expect(g.out[0]).toBe('m8')
    expect(winner(g)!.title).toBe('Guardians of the Galaxy Holiday Special')
  }
})

test('switched on mid-game, cheat mode still saves Guardians; without it, any movie can win', () => {
  for (let game = 0; game < 300; game++) {
    let g = newGame()
    for (let i = 0; i < 6; i++) g = knockOut(g, remaining(g).filter((m) => m.id !== 'm5')[0].id)
    while (!winner(g)) g = knockOut(g, pickNext(g, true).id)
    expect(winner(g)!.id).toBe('m5')
  }
  const winners = new Set<string>()
  for (let game = 0; game < 400; game++) {
    let g = newGame()
    while (!winner(g)) g = knockOut(g, pickNext(g, false).id)
    winners.add(winner(g)!.id)
  }
  expect(winners.size).toBe(16)
})

test('a list saved with 15 originals gains the new one, keeping its game', () => {
  const old = { movies: newGame().movies.slice(0, 15), out: ['m0', 'm3'] }
  const g = addNewOriginals(old, 15)
  expect(g.movies.at(-1)).toEqual({ id: 'm15', title: 'Christmas at the Cabin' })
  expect(g.out).toEqual(old.out)
  expect(addNewOriginals(old, 16)).toBe(old) // removed by hand since: stays removed
  const typed = addMovie(old, 'christmas at the cabin')
  expect(addNewOriginals(typed, 15)).toBe(typed)
  const done = { ...old, out: old.movies.slice(1).map((m) => m.id) }
  expect(winner(addNewOriginals(done, 15))!.id).toBe('m0')
})

test('the shared list adds and removes movies and keeps the game going', () => {
  const g = knockOut(knockOut(newGame(), 'm0'), 'm1')
  const next = applyShared(g, { added: [{ id: 'cgremlins', title: 'Gremlins' }], removed: ['m1', 'm2'] }, [])
  expect(next.movies.map((m) => m.id)).toEqual(['m0', ...Array.from({ length: 13 }, (_, i) => `m${i + 3}`), 'cgremlins'])
  expect(next.out).toEqual(['m0'])
  expect(applyShared(next, { added: [{ id: 'cgremlins', title: 'Gremlins' }], removed: ['m1', 'm2'] }, [])).toBe(next)
})

test('a movie added here is kept until shared, then follows the shared list', () => {
  const g = addMovie(newGame(), 'Gremlins')
  const empty = { added: [], removed: [] }
  const id = g.movies[16].id
  expect(id).toMatch(/^c[0-9a-z]{8,24}$/)
  expect(unshared(g, empty, []).map((m) => m.id)).toEqual([id])
  expect(applyShared(g, empty, [])).toBe(g)
  expect(applyShared(g, empty, [id]).movies).toHaveLength(16) // someone removed it
})

test('duplicate titles show once, and an emptied list falls back to the originals', () => {
  const twice = { added: [{ id: 'ca', title: 'Gremlins' }, { id: 'cb', title: 'GREMLINS' }, { id: 'cc', title: 'elf' }], removed: [] }
  expect(applyShared(newGame(), twice, []).movies).toHaveLength(17)
  expect(unshared(addMovie(newGame(), 'gremlins'), twice, [])).toEqual([]) // already on the shared list
  expect(applyShared(addMovie(newGame(), 'X'), { added: [], removed: newGame().movies.map((m) => m.id) }, []).movies.length).toBeGreaterThan(1)
})
