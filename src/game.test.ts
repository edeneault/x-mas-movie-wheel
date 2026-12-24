import { expect, test } from 'vitest'
import {
  FIRST_LIST, addMovie, applyShared, cleanName, knockOut, newGame, newList, pickNext, remaining, removeMovie, renameMovie, sliceAt, targetAngle, undo, winner,
} from './game'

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

test('adding ignores blanks and duplicates; removing keeps two in play during a game', () => {
  const g = newGame()
  expect(addMovie(g, '  ')).toBe(g)
  expect(addMovie(g, 'elf')).toBe(g)
  expect(remaining(addMovie(g, 'Gremlins'))).toHaveLength(17)
  let h = knockOut(g, 'm0')
  for (const m of g.movies.slice(1)) h = removeMovie(h, m.id)
  expect(remaining(h)).toHaveLength(2)
  h = g
  for (const m of g.movies) h = removeMovie(h, m.id)
  expect(h.movies).toHaveLength(0)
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

test('a list can start empty, and one movie is not a winner', () => {
  const empty = { movies: [], out: [] }
  expect(winner(empty)).toBeNull()
  const one = addMovie(empty, 'Gremlins')
  expect(one.movies[0].id).toMatch(/^[cm][0-9a-z]{1,24}$/)
  expect(winner(one)).toBeNull()
  expect(knockOut(one, one.movies[0].id)).toBe(one)
})

test('renaming keeps the movie in its place and in or out', () => {
  const g = knockOut(newGame(), 'm3')
  const next = renameMovie(g, 'm3', '  The   Holiday 2 ')
  expect(next.movies[3]).toEqual({ id: 'm3', title: 'The Holiday 2' })
  expect(next.out).toEqual(['m3'])
  expect(renameMovie(g, 'm3', 'ELF')).toBe(g)
  expect(renameMovie(g, 'm3', ' ')).toBe(g)
  expect(renameMovie(g, 'm3', 'the holiday').movies[3].title).toBe('the holiday')
})

test('the shared list replaces this one and keeps the game going', () => {
  const g = knockOut(knockOut(newGame(), 'm0'), 'm1')
  const movies = [...g.movies.filter((m) => m.id !== 'm1'), { id: 'cgremlins', title: 'Gremlins' }]
  const next = applyShared(g, movies)
  expect(next).toEqual({ movies, out: ['m0'] })
  expect(applyShared(next, [...movies])).toBe(next)
  expect(applyShared(g, g.movies.slice(0, 2)).out).toEqual([]) // only knocked-out movies are left
  expect(applyShared(g, [])).toEqual({ movies: [], out: [] })
})

test('list names are tidied, and no two are the same', () => {
  const kids = newList('Kids')
  expect(kids.id).toMatch(/^l[0-9a-z]{1,24}$/)
  const lists = [FIRST_LIST, kids]
  expect(cleanName(lists, '  New   Year ')).toBe('New Year')
  expect(cleanName(lists, 'x'.repeat(50))).toHaveLength(40)
  expect(cleanName(lists, ' ')).toBeNull()
  expect(cleanName(lists, 'KIDS')).toBeNull()
  expect(cleanName(lists, 'KIDS', kids.id)).toBe('KIDS')
})
