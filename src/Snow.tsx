import { useEffect, useRef } from 'react'

type Flake = { x: number; y: number; depth: number; phase: number; turn: number }
type Props = {
  /** The few large, soft flakes that fall in front of the page. */
  near?: boolean
  /** 1 while the wheel spins: the snow is swept along with it. */
  wind: number
  heavy: boolean
}

const sprite = (paint: (c: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const c = canvas.getContext('2d')!
  c.translate(32, 32)
  paint(c)
  return canvas
}

const softFlake = () =>
  sprite((c) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 31)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.35, '#ffffffd9')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(-32, -32, 64, 64)
  })

const crystal = () =>
  sprite((c) => {
    c.strokeStyle = '#ffffff'
    c.lineWidth = 3
    c.lineCap = 'round'
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3)
      c.stroke(new Path2D('M0 0V-27M0 -17L-8 -25M0 -17L8 -25M0 -8L-6 -14M0 -8L6 -14'))
    }
  })

/** Falling snow: far flakes are small and slow, close ones large and quick, all moved by one wind. */
export function Snow({ near = false, wind, heavy }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const weather = useRef({ wind, heavy })
  weather.current = { wind, heavy }

  useEffect(() => {
    const canvas = ref.current!
    const c = canvas.getContext('2d')
    if (!c || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const [soft, star] = [softFlake(), crystal()]
    const scale = Math.min(devicePixelRatio || 1, 2)
    let [w, h] = [0, 0]
    let flakes: Flake[] = []

    const resize = () => {
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * scale
      canvas.height = h * scale
      const count = near ? Math.min(14, w / 60) : Math.min(420, (w * h) / 2600)
      flakes = Array.from({ length: Math.round(count) }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        depth: near ? 1 + Math.random() * 0.7 : Math.random() ** 2.2,
        phase: Math.random() * 7,
        turn: Math.random() * 2 - 1,
      }))
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    let frame = 0
    let last = 0
    let gust = 0
    let flurry = 0
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const t = now / 1000
      gust += (weather.current.wind - gust) * dt * 1.2
      flurry += ((weather.current.heavy ? 1 : 0) - flurry) * dt
      const breeze = 14 * Math.sin(t * 0.23) + 9 * Math.sin(t * 0.61 + 2) + 170 * gust
      // A third of the flakes wait for the flurry when a movie wins.
      const shown = Math.round(flakes.length * (0.66 + 0.34 * flurry))

      c.setTransform(scale, 0, 0, scale, 0, 0)
      c.clearRect(0, 0, w, h)
      flakes.slice(0, shown).forEach((f, i) => {
        const pace = 0.35 + f.depth
        f.y += (30 + 62 * pace) * (1 + flurry * 0.5) * dt
        f.x += (breeze * pace + Math.sin(t * (0.7 + 0.4 * f.turn) + f.phase) * 20 * pace) * dt
        const r = near ? 9 * f.depth : 1.3 + 5 * f.depth
        if (f.y > h + r) [f.x, f.y] = [Math.random() * w, -r]
        if (f.x > w + r) f.x = -r
        if (f.x < -r) f.x = w + r
        c.globalAlpha = near ? 0.32 : 0.45 + 0.5 * f.depth
        if (!near && f.depth > 0.5 && i % 3 === 0) {
          c.save()
          c.translate(f.x, f.y)
          c.rotate(f.phase + t * f.turn)
          c.drawImage(star, -r * 1.5, -r * 1.5, r * 3, r * 3)
          c.restore()
        } else c.drawImage(soft, f.x - r, f.y - r, r * 2, r * 2)
      })
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [near])

  return <canvas ref={ref} className={near ? 'snow near' : 'snow'} aria-hidden="true" />
}
