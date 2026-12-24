import { type FormEvent, useEffect, useRef, useState } from 'react'
import {
  addMovie, knockOut, load, loadCheat, newGame, pickNext, random, remaining, removeMovie, restart, save, saveCheat, sliceAt, targetAngle, undo, winner,
} from './game'
import { outSound, tick, unlock, winSound } from './sound'
import { Wheel } from './Wheel'

type Phase = 'ready' | 'spinning' | 'leaving'

const FLAKES = Array.from({ length: 36 }, (_, i) => ({
  left: `${(i * 37.7) % 100}%`,
  width: 5 + ((i * 7) % 9),
  animationDuration: `${7 + ((i * 5) % 9)}s`,
  animationDelay: `${-((i * 3.3) % 16)}s`,
}))

const size = (title: string) => (title.length > 18 ? 'long' : undefined)

/** Calls draw with progress 0 to 1, then done. */
const animate = (ms: number, draw: (p: number) => void, done: () => void) => {
  let start = 0
  const frame = (now: number) => {
    start ||= now
    const p = Math.min(1, (now - start) / ms)
    draw(p)
    if (p < 1) requestAnimationFrame(frame)
    else done()
  }
  requestAnimationFrame(frame)
}

export function App() {
  const [game, setGame] = useState(load)
  const [phase, setPhase] = useState<Phase>('ready')
  const [leaving, setLeaving] = useState<{ id: string; size: number } | null>(null)
  const [muted, setMuted] = useState(false)
  const [editing, setEditing] = useState(false)
  const [cheat, setCheat] = useState(loadCheat)
  const [title, setTitle] = useState('')
  const disc = useRef<SVGGElement>(null)
  const angle = useRef(0)
  const taps = useRef<number[]>([])
  const mutedRef = useRef(muted)
  mutedRef.current = muted

  useEffect(() => save(game), [game])
  useEffect(() => saveCheat(cheat), [cheat])

  // Shift+W, or three quick taps on the star, turns cheat mode on. Start over (or Play again) turns it off.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.shiftKey && e.code === 'KeyW') setCheat(true)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  const tapStar = () => {
    const now = Date.now()
    taps.current = [...taps.current.filter((t) => now - t < 1000), now]
    if (taps.current.length >= 3) setCheat(true)
  }

  const startOver = () => {
    setGame(restart)
    setCheat(false)
  }

  const left = remaining(game)
  const won = winner(game)
  const busy = phase !== 'ready'
  const nameOf = (id: string) => game.movies.find((m) => m.id === id)?.title ?? ''
  const lastOut = game.out.at(-1)

  const turnTo = (deg: number) => {
    angle.current = deg
    disc.current?.setAttribute('transform', `rotate(${deg})`)
  }

  // The winner's name is written straight across the wheel, so the wheel must be level.
  useEffect(() => {
    if (won) turnTo(0)
  }, [won])

  const spin = () => {
    if (busy || left.length < 2) return
    unlock()
    setEditing(false)
    setPhase('spinning')
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const n = left.length
    const pick = pickNext(game, cheat)
    const from = angle.current % 360
    const to = targetAngle(from, left.indexOf(pick), n, calm ? 0 : 6)
    let slice = sliceAt(from, n)

    animate(
      calm ? 700 : 5200 + random() * 1200,
      (p) => {
        turnTo(from + (to - from) * (1 - (1 - p) ** 4))
        const now = sliceAt(angle.current, n)
        if (now !== slice && !mutedRef.current) tick()
        slice = now
      },
      () => {
        setPhase('leaving')
        setLeaving({ id: pick.id, size: 1 })
        const last = n === 2
        if (!mutedRef.current) outSound()
        setTimeout(() => {
          animate(
            calm ? 1 : 600,
            (p) => setLeaving({ id: pick.id, size: (1 - p) ** 2 }),
            () => {
              setGame((g) => knockOut(g, pick.id))
              setLeaving(null)
              setPhase('ready')
              if (last && !mutedRef.current) winSound()
            },
          )
        }, 1700)
      },
    )
  }

  const add = (e: FormEvent) => {
    e.preventDefault()
    setGame((g) => addMovie(g, title))
    setTitle('')
  }

  return (
    <>
      <div className={`snow ${won ? 'heavy' : ''}`} aria-hidden="true">
        {FLAKES.map((f, i) => <i key={i} style={{ ...f, height: f.width }} />)}
      </div>
      <main>
        <section className="stage">
          <Wheel movies={left} all={game.movies} leaving={leaving} spinning={phase === 'spinning'} won={!!won} cheat={cheat} onStarTap={tapStar} discRef={disc} />
        </section>

        <section className="side">
          <h1>Christmas movie wheel</h1>
          <div className="call" aria-live="polite">
            {won ? (
              <>
                <p>Tonight we're watching</p>
                <strong className={size(won.title)}>{won.title}</strong>
              </>
            ) : phase === 'spinning' ? (
              <>
                <p>Round and round it goes</p>
                <strong>Who's out?</strong>
              </>
            ) : leaving || lastOut ? (
              <>
                <p>{left.length - (leaving ? 1 : 0)} still in the running</p>
                <strong className={size(nameOf(leaving?.id ?? lastOut!))}>{nameOf(leaving?.id ?? lastOut!)} is out!</strong>
              </>
            ) : (
              <>
                <p>Land on a movie and it's out</p>
                <strong>Last one left wins</strong>
              </>
            )}
          </div>
          {won ? (
            <button className="spin" onClick={startOver}>Play again</button>
          ) : (
            <button className="spin" onClick={spin} disabled={busy}>Spin</button>
          )}
          <div className="tools">
            <button onClick={() => setGame(undo)} disabled={busy || !game.out.length}>Undo</button>
            <button onClick={startOver} disabled={busy || !game.out.length}>Start over</button>
            <button onClick={() => setEditing(!editing)} disabled={busy} aria-expanded={editing}>
              {editing ? 'Done' : 'Edit movies'}
            </button>
            <button onClick={() => setMuted(!muted)} aria-pressed={muted}>{muted ? 'Sound off' : 'Sound on'}</button>
          </div>
        </section>

        <section className="list">
          <h2>{editing ? 'Edit the movies' : 'The movies'}</h2>
          {editing && (
            <form onSubmit={add}>
              <input id="movie" aria-label="Movie to add" placeholder="Add a movie" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
              <button>Add</button>
              <button type="button" onClick={() => setGame(newGame())}>Restore the original 15</button>
            </form>
          )}
          <ul>
            {game.movies.map((m) => {
              const place = game.out.indexOf(m.id) + 1
              return (
                <li key={m.id} className={place ? 'out' : m.id === won?.id ? 'winner' : ''}>
                  <span>{m.title}</span>
                  {editing ? (
                    <button aria-label={`Remove ${m.title}`} disabled={!place && left.length <= 2} onClick={() => setGame((g) => removeMovie(g, m.id))}>Remove</button>
                  ) : (
                    <small>{place ? `Out, spin ${place}` : m.id === won?.id ? 'Winner' : 'In'}</small>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      </main>
    </>
  )
}
