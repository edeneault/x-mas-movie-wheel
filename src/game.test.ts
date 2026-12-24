import { expect, test } from 'vitest'
import { addMovie, knockOut, newGame, pickNext, remaining, removeMovie, sliceAt, targetAngle, undo, winner } from './game'

test('starts with the 15 movies', () => {
  expect(remaining(newGame())).toHaveLength(15)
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

test('14 spins leave one winner, and no movie goes out twice', () => {
  let g = newGame()
  for (let spin = 0; spin < 14; spin++) {
    expect(winner(g)).toBeNull()
    g = knockOut(g, remaining(g)[spin % remaining(g).length].id)
  }
  expect(new Set(g.out).size).toBe(14)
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
  expect(remaining(addMovie(g, 'Gremlins'))).toHaveLength(16)
  let h = g
  for (const m of g.movies) h = removeMovie(h, m.id)
  expect(remaining(h)).toHaveLength(2)
})

test('cheat mode always picks White Chicks while it is in', () => {
  const g = newGame()
  for (const r of [0, 0.3, 0.999]) expect(pickNext(g, true, r).title).toBe('White Chicks')
  const after = knockOut(g, pickNext(g, true).id)
  expect(pickNext(after, true, 0).title).toBe('The Grinch')
  expect(pickNext(after, true, 0.999).title).toBe('Prancer')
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
  expect(winners.size).toBe(15)
})
