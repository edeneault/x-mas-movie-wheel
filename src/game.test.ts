import { expect, test } from 'vitest'
import { addMovie, knockOut, newGame, remaining, removeMovie, sliceAt, targetAngle, undo, winner } from './game'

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
