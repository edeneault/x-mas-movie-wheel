import { useEffect, useRef, useState } from 'react'
import { Medallion } from './Medallion'
import { drumRoll, winSound } from './sound'
import { treats } from './treats'

type Props = { title: string; muted: boolean; onClose: () => void; onAgain: () => void }

/** Where the bulbs sit around the sign, as percentages, in order round the edge. */
const BULBS = [
  ...Array.from({ length: 13 }, (_, i) => [((i + 0.5) / 13) * 100, 0]),
  ...Array.from({ length: 5 }, (_, i) => [100, ((i + 0.5) / 5) * 100]),
  ...Array.from({ length: 13 }, (_, i) => [100 - ((i + 0.5) / 13) * 100, 100]),
  ...Array.from({ length: 5 }, (_, i) => [0, 100 - ((i + 0.5) / 5) * 100]),
]

/** The big finish: the curtains close, a drum rolls, and they open on the winning movie's name in lights. */
export function Reveal({ title, muted, onClose, onAgain }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const quiet = useRef(muted)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    dialog.current!.showModal()
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!calm && !quiet.current) drumRoll(2.2)
    let stop = () => {}
    const timer = setTimeout(
      () => {
        setOpen(true)
        if (!quiet.current) winSound()
        if (!calm && canvas.current) stop = treats(canvas.current)
      },
      calm ? 0 : 2400,
    )
    return () => {
      clearTimeout(timer)
      stop()
    }
  }, [])

  return (
    <dialog ref={dialog} className={`reveal ${open ? 'open' : ''}`} aria-label={`Tonight's movie is ${title}`} onClose={onClose}>
      <div className="rays" />
      <canvas ref={canvas} />
      <div className="show">
        <div className="sign">
          <svg viewBox="-58 -58 116 116" aria-hidden="true"><Medallion /></svg>
          <p>Tonight we're watching</p>
          <strong className={title.length > 18 ? 'long' : undefined}>{title}</strong>
          {BULBS.map(([left, top], i) => (
            <i key={i} style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${(i % 3) * -0.3}s` }} />
          ))}
        </div>
        <div className="actions">
          <button className="spin" onClick={() => dialog.current!.close()}>Movie time</button>
          <button className="again" onClick={onAgain}>Play again</button>
        </div>
      </div>
      <div className="curtain left" />
      <div className="curtain right" />
      <p className="hush">And tonight's movie is...</p>
    </dialog>
  )
}
