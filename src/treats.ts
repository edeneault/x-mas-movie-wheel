// The winner's shower: Christmas treats fly up from the bottom corners, tumble down and pile up.
type Paint = (c: CanvasRenderingContext2D) => void
type Piece = {
  x: number; y: number; vx: number; vy: number
  size: number; art: HTMLCanvasElement
  angle: number; spin: number; sway: number
  floor: number; landed: boolean
}

const between = (a: number, b: number) => a + (b - a) * Math.random()

/** Each picture is drawn once, in a box from -50 to 50, then stamped. */
const sprite = (paint: Paint) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 144
  const c = canvas.getContext('2d')!
  c.translate(72, 72)
  c.scale(1.36, 1.36)
  c.lineCap = c.lineJoin = 'round'
  paint(c)
  return canvas
}

const ball = (c: CanvasRenderingContext2D, x: number, y: number, r: number, light: string, base: string, dark: string) => {
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.05, x, y, r)
  g.addColorStop(0, light)
  g.addColorStop(0.45, base)
  g.addColorStop(1, dark)
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, r, 0, 7)
  c.fill()
}

const candyCane: Paint = (c) => {
  const cane = new Path2D('M-14 42V-16A17 17 0 0 1 20 -16V-8')
  c.strokeStyle = '#8f1220'
  c.lineWidth = 19
  c.stroke(cane)
  c.strokeStyle = '#fffaf0'
  c.lineWidth = 15
  c.stroke(cane)
  c.strokeStyle = '#d8202f'
  c.lineCap = 'butt'
  c.setLineDash([9, 11])
  c.stroke(cane)
  c.setLineDash([])
  c.lineCap = 'round'
  c.strokeStyle = '#ffffff99'
  c.lineWidth = 3
  c.stroke(new Path2D('M-18 38V-16A21 21 0 0 1 -4 -35'))
}

const gingerbread: Paint = (c) => {
  const body = new Path2D('M0 -8V16M-27 -4L0 0L27 -4M-17 38L0 14L17 38')
  for (const [color, grow] of [['#6d3713', 4], ['#b8692c', 0]] as const) {
    c.strokeStyle = c.fillStyle = color
    c.lineWidth = 19 + grow
    c.stroke(body)
    c.beginPath()
    c.arc(0, -27, 17 + grow / 2, 0, 7)
    c.fill()
  }
  c.strokeStyle = '#fff6e4'
  c.lineWidth = 3
  c.stroke(new Path2D('M-31 -11L-28 4M31 -11L28 4M-24 31L-12 41M24 31L12 41M-8 -23Q0 -15 8 -23'))
  c.fillStyle = '#fff6e4'
  for (const [x, y] of [[-6, -31], [6, -31]]) {
    c.beginPath()
    c.arc(x, y, 2.8, 0, 7)
    c.fill()
  }
  ball(c, 0, -3, 3.8, '#ff9c92', '#d8202f', '#8f1220')
  ball(c, 0, 10, 3.8, '#b5f0c8', '#24855a', '#0f4a36')
}

const present = (box: string, side: string, ribbon: string): Paint => (c) => {
  c.fillStyle = box
  c.beginPath()
  c.roundRect(-32, -12, 64, 50, 4)
  c.fill()
  c.fillStyle = side
  c.beginPath()
  c.roundRect(-37, -23, 74, 15, 4)
  c.fill()
  c.fillStyle = ribbon
  c.fillRect(-6, -23, 12, 61)
  c.strokeStyle = ribbon
  c.lineWidth = 7
  c.stroke(new Path2D('M0 -24C-12 -46 -32 -42 -24 -28C-20 -22 -8 -23 0 -24C12 -46 32 -42 24 -28C20 -22 8 -23 0 -24'))
}

const ornament = (light: string, base: string, dark: string): Paint => (c) => {
  c.strokeStyle = '#e6a62f'
  c.lineWidth = 4
  c.beginPath()
  c.arc(0, -39, 6, 0, 7)
  c.stroke()
  c.fillStyle = '#e6a62f'
  c.fillRect(-8, -34, 16, 10)
  ball(c, 0, 6, 32, light, base, dark)
  c.strokeStyle = '#ffffffb0'
  c.lineWidth = 3.5
  c.stroke(new Path2D('M-30 6L-20 -2L-10 6L0 -2L10 6L20 -2L30 6'))
}

const holly: Paint = (c) => {
  const leaf = new Path2D('M0 0Q8 -16 17 -10Q22 -22 32 -15Q38 -22 48 -18Q42 -9 45 0Q34 0 32 9Q22 5 16 11Q9 3 0 0Z')
  for (const turn of [-0.35, Math.PI + 0.35]) {
    c.save()
    c.rotate(turn)
    if (turn > 1) c.scale(1, -1)
    c.fillStyle = '#1f7a4d'
    c.fill(leaf)
    c.strokeStyle = '#0c3d28'
    c.lineWidth = 2.5
    c.stroke(leaf)
    c.stroke(new Path2D('M4 -1L38 -9'))
    c.restore()
  }
  for (const [x, y] of [[-8, 5], [8, 5], [0, -8]]) ball(c, x, y, 9.5, '#ffb3a8', '#d8202f', '#7d0d1b')
}

const snowflake: Paint = (c) => {
  c.strokeStyle = '#ffffff'
  c.lineWidth = 5
  for (let i = 0; i < 6; i++) {
    c.rotate(Math.PI / 3)
    c.stroke(new Path2D('M0 0V-42M0 -26L-12 -38M0 -26L12 -38M0 -12L-9 -21M0 -12L9 -21'))
  }
}

/** Starts the show and returns a function that stops it. */
export const treats = (canvas: HTMLCanvasElement) => {
  const c = canvas.getContext('2d')
  if (!c) return () => {}
  const scale = Math.min(devicePixelRatio || 1, 2)
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  canvas.width = w * scale
  canvas.height = h * scale

  const flake = sprite(snowflake)
  const art = [
    candyCane, gingerbread, holly, candyCane, gingerbread,
    present('#c3182a', '#e23a48', '#f6cc67'),
    present('#1f7a4d', '#2f9a66', '#fff3c4'),
    ornament('#ffd0c8', '#d8202f', '#6e0a16'),
    ornament('#fff4c9', '#e6a62f', '#8a5410'),
  ].map(sprite)
  const big = Math.max(17, Math.min(34, Math.min(w, h) / 24))
  let pieces: Piece[] = []

  const add = (x: number, y: number, vx: number, vy: number) => {
    const snow = Math.random() < 0.3
    const size = snow ? big * between(0.35, 0.65) : big * between(0.8, 1.3)
    pieces.push({
      x, y, vx, vy, size,
      art: snow ? flake : art[Math.floor(Math.random() * art.length)],
      angle: between(0, 6),
      spin: between(-3.5, 3.5),
      sway: between(0, 6),
      // Snowflakes drift off the bottom; everything else settles in an uneven pile.
      floor: snow ? h + 80 : h - size * between(0.2, 2.6),
      landed: false,
    })
  }

  const fire = (count: number) => {
    const power = Math.sqrt(h) * 44 // enough to reach near the top of any screen
    for (let i = 0; i < count; i++) {
      const left = i % 2 === 0
      const aim = between(0.95, 1.45)
      const v = power * between(0.55, 1.05)
      add(left ? -20 : w + 20, h, Math.cos(aim) * v * (left ? 1 : -1) * Math.min(1.5, w / 650 + 0.4), -Math.sin(aim) * v)
    }
  }

  const volley = Math.round(Math.min(75, 26 + w / 28))
  const cues = [0, 0.6, 1.4, 2.8]
  let frame = 0
  let start = 0
  let last = 0
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw)
    start ||= now
    const dt = Math.min(0.04, (now - (last || now)) / 1000)
    last = now
    const t = (now - start) / 1000
    if (cues.length && t >= cues[0]) {
      cues.shift()
      fire(volley)
    }
    if (t > 3 && pieces.length < volley * 5 && Math.random() < dt * 7) add(between(0, w), -50, between(-20, 20), between(40, 90))

    c.setTransform(scale, 0, 0, scale, 0, 0)
    c.clearRect(0, 0, w, h)
    pieces = pieces.filter((p) => p.y < h + 70)
    for (const p of pieces) {
      if (!p.landed) {
        p.vx *= 1 - 1.1 * dt
        p.vy += 1000 * dt
        if (p.vy > 190) p.vy += (190 - p.vy) * Math.min(1, 5 * dt) // floats down gently
        p.x += (p.vx + Math.sin(t * 2 + p.sway) * 22) * dt
        p.y += p.vy * dt
        p.angle += p.spin * dt
        if (p.vy > 0 && p.y >= p.floor) [p.y, p.landed] = [p.floor, true]
      }
      c.save()
      c.translate(p.x, p.y)
      c.rotate(p.angle)
      c.drawImage(p.art, -p.size, -p.size, p.size * 2, p.size * 2)
      c.restore()
    }
  }
  frame = requestAnimationFrame(draw)
  return () => cancelAnimationFrame(frame)
}
