import { type FormEvent, useEffect, useRef, useState } from 'react'
import {
  addMovie, applyShared, knockOut, load, loadCheat, loadSeen, newGame, pickNext, random, remaining, removeMovie, restart, save, saveCheat, saveSeen, sliceAt,
  targetAngle, undo, unshared, winner,
  type SharedList,
} from './game'
import { Reveal } from './Reveal'
import { canShare, connect, type Shared } from './shared'
import { outSound, tick, unlock } from './sound'
import { Snow } from './Snow'
import { Wheel } from './Wheel'

type Phase = 'ready' | 'spinning' | 'leaving'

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
  const [reveal, setReveal] = useState(false)
  const [list, setList] = useState<SharedList | null>(null)
  const [sure, setSure] = useState(false)
  const shared = useRef<Shared | null>(null)
  const [title, setTitle] = useState('')
  const disc = useRef<SVGGElement>(null)
  const angle = useRef(0)
  const taps = useRef<number[]>([])
  const mutedRef = useRef(muted)
  mutedRef.current = muted

  useEffect(() => save(game), [game])
  useEffect(() => saveCheat(cheat), [cheat])

  // Shift+W, or three quick taps on the middle of the wheel, turns cheat mode on or off. Start over (or Play again) also turns it off.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.shiftKey && e.code === 'KeyW') setCheat((on) => !on)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  const tapHub = () => {
    const now = Date.now()
    taps.current = [...taps.current.filter((t) => now - t < 1000), now]
    if (taps.current.length < 3) return
    taps.current = []
    setCheat((on) => !on)
  }

  const startOver = () => {
    setGame(restart)
    setCheat(false)
    setReveal(false)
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

  useEffect(() => {
    if (!canShare) return
    connect(setList).then(
      (s) => (shared.current = s),
      (e) => console.warn('Shared list:', e),
    )
  }, [])

  // Changes from other devices wait for a spin or a win to finish, so the wheel never shifts mid-turn.
  useEffect(() => {
    if (!list || busy || won) return
    const seen = loadSeen()
    unshared(game, list, seen).forEach((m) => shared.current?.add(m))
    setGame((g) => applyShared(g, list, seen))
    saveSeen([...new Set([...seen, ...list.added.map((m) => m.id)])].slice(-500))
  }, [list, busy, won])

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
              if (last) setReveal(true)
            },
          )
        }, 1700)
      },
    )
  }

  const add = (e: FormEvent) => {
    e.preventDefault()
    const next = addMovie(game, title)
    if (next !== game) shared.current?.add(next.movies.at(-1)!)
    setGame(next)
    setTitle('')
  }

  const remove = (id: string) => {
    const next = removeMovie(game, id)
    if (next !== game) shared.current?.remove(id)
    setGame(next)
  }

  const restoreOriginals = () => {
    if (list && !sure) return setSure(true)
    shared.current?.restore()
    setGame(newGame())
    setSure(false)
  }

  return (
    <main>
        <div className="hero">
          <Snow wind={phase === 'spinning' ? 1 : 0} heavy={!!won} />
          <Snow near wind={phase === 'spinning' ? 1 : 0} heavy={!!won} />
        <section className="stage">
          <Wheel movies={left} all={game.movies} leaving={leaving} spinning={phase === 'spinning'} won={!!won} cheat={cheat} onHubTap={tapHub} discRef={disc} />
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

        </div>
        {reveal && won && <Reveal title={won.title} muted={muted} onClose={() => setReveal(false)} onAgain={startOver} />}

        <section className="list">
          <h2>{editing ? 'Edit the movies' : 'The movies'}</h2>
          {editing && (
            <form onSubmit={add}>
              <input id="movie" aria-label="Movie to add" placeholder="Add a movie" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
              <button>Add</button>
              <button type="button" onClick={restoreOriginals} onBlur={() => setSure(false)}>{sure ? "Remove everyone's changes?" : 'Restore the original list'}</button>
            </form>
          )}
          {editing && <p className="where">{list ? 'Changes show up on every device.' : 'Changes are saved on this device only.'}</p>}
          <ul>
            {game.movies.map((m) => {
              const place = game.out.indexOf(m.id) + 1
              return (
                <li key={m.id} className={place ? 'out' : m.id === won?.id ? 'winner' : ''}>
                  <span>{m.title}</span>
                  {editing ? (
                    <button aria-label={`Remove ${m.title}`} disabled={!place && left.length <= 2} onClick={() => remove(m.id)}>Remove</button>
                  ) : (
                    <small>{place ? `Out, spin ${place}` : m.id === won?.id ? 'Winner' : 'In'}</small>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
    </main>
  )
}
