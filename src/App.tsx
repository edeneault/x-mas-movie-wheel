import { type FormEvent, useEffect, useRef, useState } from 'react'
import {
  addMovie, applyShared, canRemove, knockOut, load, loadCheat, loadYears, pickNext, random, remaining, removeMovie, renameMovie, restart, save, saveCheat,
  saveYears, sliceAt, targetAngle, undo, winner,
  type Movie,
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

/** Keeps track of the years and shows the wheel for one of them, the newest unless another is picked. */
export function App() {
  const [years, setYears] = useState(loadYears)
  const [year, setYear] = useState(() => years.at(-1)!)
  const [started, setStarted] = useState(false)
  const [shared] = useState(() => (canShare ? connect() : null))

  useEffect(() => saveYears(years), [years])

  useEffect(() => {
    if (!shared) return
    let first = true
    let stop = () => {}
    shared.then(
      (s) => {
        stop = s.watchYears((found) => {
          setYears(found)
          // Later on, a year started elsewhere only joins the menu, so it never interrupts a game.
          if (first) setYear(found.at(-1)!)
          first = false
        })
      },
      (e) => console.warn('Shared list:', e),
    )
    return () => stop()
  }, [shared])

  const pickYear = (next: number) => {
    setYear(next)
    setStarted(false)
  }

  const startYear = (next: number) => {
    shared?.then((s) => s.startYear(next))
    setYears([...years, next])
    setYear(next)
    setStarted(true)
  }

  return <YearWheel key={year} year={year} years={years} shared={shared} startEditing={started} onYear={pickYear} onStartYear={startYear} />
}

type YearProps = {
  year: number
  years: number[]
  shared: Promise<Shared> | null
  startEditing: boolean
  onYear: (year: number) => void
  onStartYear: (year: number) => void
}

function YearWheel({ year, years, shared, startEditing, onYear, onStartYear }: YearProps) {
  const [game, setGame] = useState(() => load(year))
  const [phase, setPhase] = useState<Phase>('ready')
  const [leaving, setLeaving] = useState<{ id: string; size: number } | null>(null)
  const [muted, setMuted] = useState(false)
  const [editing, setEditing] = useState(startEditing)
  const [cheat, setCheat] = useState(loadCheat)
  const [reveal, setReveal] = useState(false)
  const [list, setList] = useState<Movie[] | null>(null)
  const [sure, setSure] = useState<'clear' | 'start' | null>(null)
  const [title, setTitle] = useState('')
  const [renaming, setRenaming] = useState<Movie | null>(null)
  const [taken, setTaken] = useState(false)
  const disc = useRef<SVGGElement>(null)
  const angle = useRef(0)
  const taps = useRef<number[]>([])
  const mutedRef = useRef(muted)
  mutedRef.current = muted

  useEffect(() => save(year, game), [year, game])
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
    let gone = false
    let stop = () => {}
    shared?.then(
      (s) => {
        if (!gone) stop = s.watchMovies(year, setList)
      },
      () => {}, // App has reported it
    )
    return () => {
      gone = true
      stop()
    }
  }, [shared, year])

  // Changes from other devices wait for a spin or a win to finish, so the wheel never shifts mid-turn.
  useEffect(() => {
    if (list && !busy && !won) setGame((g) => applyShared(g, list))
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

  /** Shows a change right away and sends it to the other devices. */
  const change = (next: typeof game, send: (s: Shared) => void) => {
    setTaken(next === game)
    if (next === game) return false
    shared?.then(send, () => {})
    setGame(next)
    return true
  }

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const next = addMovie(game, title)
    if (change(next, (s) => s.add(year, next.movies.at(-1)!))) setTitle('')
  }

  const rename = (e: FormEvent) => {
    e.preventDefault()
    if (!renaming?.title.trim()) return
    const next = renameMovie(game, renaming.id, renaming.title)
    const clean = next.movies.find((m) => m.id === renaming.id)?.title
    if (!clean || change(next, (s) => s.rename(year, renaming.id, clean))) setRenaming(null)
  }

  const clear = () => {
    if (sure !== 'clear') return setSure('clear')
    const ids = game.movies.map((m) => m.id)
    change({ movies: [], out: [] }, (s) => s.remove(year, ids))
    setSure(null)
  }

  const newest = years.at(-1)!
  const thisYear = new Date().getFullYear()
  const start = () => (sure === 'start' ? onStartYear(thisYear) : setSure('start'))
  const doneEditing = () => {
    setRenaming(null)
    setTaken(false)
    setEditing(!editing)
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
            ) : left.length < 2 ? (
              <>
                <p>The wheel needs at least two</p>
                <strong>Add some movies</strong>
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
            <button className="spin" onClick={spin} disabled={busy || left.length < 2}>Spin</button>
          )}
          <div className="tools">
            <button onClick={() => setGame(undo)} disabled={busy || !game.out.length}>Undo</button>
            <button onClick={startOver} disabled={busy || !game.out.length}>Start over</button>
            <button onClick={doneEditing} disabled={busy || year !== newest} aria-expanded={editing}>
              {editing ? 'Done' : 'Edit movies'}
            </button>
            <button onClick={() => setMuted(!muted)} aria-pressed={muted}>{muted ? 'Sound off' : 'Sound on'}</button>
          </div>
        </section>

        </div>
        {reveal && won && <Reveal title={won.title} muted={muted} onClose={() => setReveal(false)} onAgain={startOver} />}

        <section className="list">
          <h2>{editing ? `Edit the ${year} movies` : `The ${year} movies`}</h2>
          {years.length > 1 && (
            <label className="years">
              Show the list from{' '}
              <select value={year} disabled={busy} onChange={(e) => onYear(Number(e.target.value))}>
                {[...years].reverse().map((y) => <option key={y}>{y}</option>)}
              </select>
            </label>
          )}
          {editing && (
            <>
              <form onSubmit={add}>
                <input id="movie" aria-label="Movie to add" placeholder="Add a movie" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
                <button>Add</button>
                <button type="button" onClick={clear} onBlur={() => setSure(null)} disabled={!game.movies.length}>
                  {sure === 'clear' ? `Remove all ${game.movies.length} movies?` : 'Clear the list'}
                </button>
                {thisYear > newest && (
                  <button type="button" onClick={start} onBlur={() => setSure(null)}>
                    {sure === 'start' ? `Start ${thisYear} with an empty list?` : `Start the ${thisYear} list`}
                  </button>
                )}
              </form>
              <p className="where" role="status">
                {taken
                  ? 'That movie is already on the list.'
                  : list
                    ? 'Changes show up on every device.'
                    : shared
                      ? "Can't reach the shared list yet. Changes are saved here and sent when it's back."
                      : 'Changes are saved on this device only.'}
              </p>
            </>
          )}
          <ul className={editing ? 'editing' : undefined}>
            {game.movies.map((m) => {
              const place = game.out.indexOf(m.id) + 1
              if (editing && renaming?.id === m.id)
                return (
                  <li key={m.id}>
                    <form className="rename" onSubmit={rename}>
                      <input
                        autoFocus
                        aria-label={`New name for ${m.title}`}
                        maxLength={60}
                        value={renaming.title}
                        onChange={(e) => setRenaming({ ...renaming, title: e.target.value })}
                        onKeyDown={(e) => e.key === 'Escape' && setRenaming(null)}
                      />
                      <button>Save</button>
                    </form>
                  </li>
                )
              return (
                <li key={m.id} className={place ? 'out' : m.id === won?.id ? 'winner' : ''}>
                  <span>{m.title}</span>
                  {editing ? (
                    <div className="edit">
                      <button aria-label={`Rename ${m.title}`} onClick={() => setRenaming(m)}>Rename</button>
                      <button
                        aria-label={`Remove ${m.title}`}
                        disabled={!canRemove(game, m.id)}
                        onClick={() => change(removeMovie(game, m.id), (s) => s.remove(year, [m.id]))}
                      >
                        Remove
                      </button>
                    </div>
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
