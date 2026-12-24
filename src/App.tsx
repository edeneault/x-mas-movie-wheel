import { type FormEvent, useEffect, useRef, useState } from 'react'
import {
  addMovie, applyShared, canRemove, cleanName, knockOut, load, loadCheat, loadLists, loadPicked, newList, pickNext, random, remaining, removeMovie, renameMovie,
  restart, save, saveCheat, saveLists, savePicked, sliceAt, targetAngle, undo, winner,
  type List, type Movie,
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

/** The list to show: the one wanted if it still exists, or else the newest. */
const choose = (lists: List[], wanted: string | null) => lists.find((l) => l.id === wanted) ?? lists.at(-1)!

/** Keeps track of the lists and shows the wheel for one of them. */
export function App() {
  const [lists, setLists] = useState(loadLists)
  const [current, setCurrent] = useState(() => choose(lists, loadPicked()).id)
  const [known, setKnown] = useState(false) // whether the database has said which lists there are
  const [created, setCreated] = useState<string | null>(null)
  const [shared] = useState(() => (canShare ? connect() : null))
  const list = choose(lists, current)

  useEffect(() => saveLists(lists), [lists])

  useEffect(() => {
    let first = true
    let stop = () => {}
    shared?.then(
      (s) => {
        stop = s.watchLists((found) => {
          setLists(found)
          // Later on, a list made elsewhere only joins the menu, so it never interrupts a game.
          if (first) setCurrent(choose(found, loadPicked()).id)
          else setCurrent((now) => choose(found, now).id)
          first = false
          setKnown(true)
        })
      },
      (e) => console.warn('Shared list:', e),
    )
    return () => stop()
  }, [shared])

  const send = (change: (s: Shared) => void) => void shared?.then(change, () => {})

  const pick = (id: string) => {
    setCurrent(id)
    setCreated(null)
    savePicked(id)
  }

  const create = (name: string, movies: Movie[]) => {
    const made = newList(name)
    save(made.id, { movies, out: [] })
    send((s) => s.createList(made, movies))
    setLists([...lists, made])
    pick(made.id)
    setCreated(made.id)
  }

  const rename = (name: string) => {
    send((s) => s.renameList(list.id, name))
    setLists(lists.map((l) => (l.id === list.id ? { ...l, name } : l)))
  }

  const remove = (movies: Movie[]) => {
    const rest = lists.filter((l) => l.id !== list.id)
    if (!rest.length) return
    send((s) => s.deleteList(list.id, movies.map((m) => m.id)))
    setLists(rest)
    pick(choose(rest, null).id)
  }

  return (
    <ListWheel
      key={list.id}
      list={list}
      lists={lists}
      shared={shared}
      known={known}
      startEditing={created === list.id}
      onPick={pick}
      onCreate={create}
      onRename={rename}
      onDelete={remove}
    />
  )
}

type ListProps = {
  list: List
  lists: List[]
  shared: Promise<Shared> | null
  known: boolean
  startEditing: boolean
  onPick: (id: string) => void
  onCreate: (name: string, movies: Movie[]) => void
  onRename: (name: string) => void
  onDelete: (movies: Movie[]) => void
}

function ListWheel({ list, lists, shared, known, startEditing, onPick, onCreate, onRename, onDelete }: ListProps) {
  const [game, setGame] = useState(() => load(list.id))
  const [phase, setPhase] = useState<Phase>('ready')
  const [leaving, setLeaving] = useState<{ id: string; size: number } | null>(null)
  const [muted, setMuted] = useState(false)
  const [editing, setEditing] = useState(startEditing)
  const [cheat, setCheat] = useState(loadCheat)
  const [reveal, setReveal] = useState(false)
  const [latest, setLatest] = useState<Movie[] | null>(null)
  const [sure, setSure] = useState<'clear' | 'delete' | null>(null)
  const [title, setTitle] = useState('')
  const [renaming, setRenaming] = useState<Movie | null>(null)
  const [taken, setTaken] = useState(false)
  const [naming, setNaming] = useState<{ what: 'new' | 'rename'; name: string; copy: boolean; taken: boolean } | null>(null)
  const disc = useRef<SVGGElement>(null)
  const angle = useRef(0)
  const taps = useRef<number[]>([])
  const mutedRef = useRef(muted)
  mutedRef.current = muted

  useEffect(() => save(list.id, game), [list.id, game])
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
    if (!known) return // the list may not be in the database yet, and would look empty
    let gone = false
    let stop = () => {}
    shared?.then(
      (s) => {
        if (!gone) stop = s.watchMovies(list.id, setLatest)
      },
      () => {}, // App has reported it
    )
    return () => {
      gone = true
      stop()
    }
  }, [shared, known, list.id])

  // Changes from other devices wait for a spin or a win to finish, so the wheel never shifts mid-turn.
  useEffect(() => {
    if (latest && !busy && !won) setGame((g) => applyShared(g, latest))
  }, [latest, busy, won])

  const spin = () => {
    if (busy || left.length < 2) return
    unlock()
    savePicked(list.id) // so that reloading the page comes back to this game
    setNaming(null)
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
    if (change(next, (s) => s.add(list.id, next.movies.at(-1)!))) setTitle('')
  }

  const rename = (e: FormEvent) => {
    e.preventDefault()
    if (!renaming?.title.trim()) return
    const next = renameMovie(game, renaming.id, renaming.title)
    const clean = next.movies.find((m) => m.id === renaming.id)?.title
    if (!clean || change(next, (s) => s.rename(list.id, renaming.id, clean))) setRenaming(null)
  }

  const clear = () => {
    if (sure !== 'clear') return setSure('clear')
    const ids = game.movies.map((m) => m.id)
    change({ movies: [], out: [] }, (s) => s.remove(list.id, ids))
    setSure(null)
  }

  const name = (e: FormEvent) => {
    e.preventDefault()
    if (!naming?.name.trim()) return
    const clean = cleanName(lists, naming.name, naming.what === 'rename' ? list.id : undefined)
    if (!clean) return setNaming({ ...naming, taken: true })
    if (naming.what === 'new') return onCreate(clean, naming.copy ? game.movies : [])
    onRename(clean)
    setNaming(null)
  }

  const deleteList = () => (sure === 'delete' ? onDelete(game.movies) : setSure('delete'))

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
            <button onClick={doneEditing} disabled={busy} aria-expanded={editing}>
              {editing ? 'Done' : 'Edit movies'}
            </button>
            <button onClick={() => setMuted(!muted)} aria-pressed={muted}>{muted ? 'Sound off' : 'Sound on'}</button>
          </div>
        </section>

        </div>
        {reveal && won && <Reveal title={won.title} muted={muted} onClose={() => setReveal(false)} onAgain={startOver} />}

        <section className="list">
          <h2>{editing ? `Edit ${list.name}` : list.name}</h2>
          <div className="lists">
            {lists.length > 1 && (
              <select aria-label="List to show" value={list.id} disabled={busy} onChange={(e) => onPick(e.target.value)}>
                {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            )}
            <button disabled={busy} onClick={() => setNaming({ what: 'new', name: '', copy: false, taken: false })}>New list</button>
            {editing && (
              <>
                <button onClick={() => setNaming({ what: 'rename', name: list.name, copy: false, taken: false })}>Rename list</button>
                {lists.length > 1 && (
                  <button onClick={deleteList} onBlur={() => setSure(null)}>
                    {sure === 'delete' ? `Delete ${list.name} for everyone?` : 'Delete list'}
                  </button>
                )}
              </>
            )}
          </div>
          {naming && (
            <form className="naming" onSubmit={name} onKeyDown={(e) => e.key === 'Escape' && setNaming(null)}>
              <input
                key={naming.what}
                autoFocus
                aria-label={naming.what === 'new' ? 'Name of the new list' : `New name for ${list.name}`}
                placeholder="Name the list"
                maxLength={40}
                value={naming.name}
                onChange={(e) => setNaming({ ...naming, name: e.target.value, taken: false })}
              />
              <button>{naming.what === 'new' ? 'Create' : 'Save'}</button>
              <button type="button" onClick={() => setNaming(null)}>Cancel</button>
              {naming.what === 'new' && game.movies.length > 0 && (
                <label>
                  <input type="checkbox" checked={naming.copy} onChange={(e) => setNaming({ ...naming, copy: e.target.checked })} />
                  Start with a copy of these {game.movies.length} movies
                </label>
              )}
              {naming.taken && <p role="alert">Another list already has that name.</p>}
            </form>
          )}
          {editing && (
            <>
              <form onSubmit={add}>
                <input id="movie" aria-label="Movie to add" placeholder="Add a movie" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
                <button>Add</button>
                <button type="button" onClick={clear} onBlur={() => setSure(null)} disabled={!game.movies.length}>
                  {sure === 'clear' ? `Remove all ${game.movies.length} movies?` : 'Clear the list'}
                </button>
              </form>
              <p className="where" role="status">
                {taken
                  ? 'That movie is already on the list.'
                  : latest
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
                        onClick={() => change(removeMovie(game, m.id), (s) => s.remove(list.id, [m.id]))}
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
