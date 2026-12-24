// Paints the wheel's wreath on a canvas; render.mjs saves it as src/art/wreath.webp. Seeded, so it repeats.
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const between = (a, b) => a + (b - a) * rnd()
const mix = (a, b, t) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * Math.max(0, Math.min(1, t)))).join(',')})`
}
const TAU = Math.PI * 2

function glow(c, x, y, r, color, alpha = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = alpha
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
  c.restore()
}

function bulb(c, x, y, r, color) {
  glow(c, x, y, r * 6, color, 0.5)
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
  c.fillStyle = '#ffffffdd'
  c.beginPath()
  c.arc(x - r * 0.25, y - r * 0.25, r * 0.45, 0, TAU)
  c.fill()
}

/** A fir wreath in a 760-unit square, open in the middle for the wheel. */
function wreath(c, S) {
  const k = S / 760
  c.scale(k, k)
  c.translate(380, 380)
  c.lineCap = 'round'
  const n = 26000
  for (let i = 0; i < n; i++) {
    const layer = i / n
    const a = rnd() * TAU
    const spread = 30 * (1 - layer * 0.35)
    const r = 326 + between(-spread, spread) * between(0.4, 1)
    const side = r > 326 ? 1 : -1
    const dir = a + Math.PI / 2 + side * between(0.1, 1)
    const len = between(9, 20)
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    const light = -Math.cos(a - Math.PI * 0.25) * 0.15
    c.strokeStyle = mix('#04211a', '#4c9a63', layer * 0.62 + light + between(-0.18, 0.2))
    c.lineWidth = between(1.1, 2.2)
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + Math.cos(dir) * len, y + Math.sin(dir) * len)
    c.stroke()
    if (layer > 0.8 && rnd() < 0.12) {
      c.strokeStyle = '#ffffffcc'
      c.lineWidth = 2.4
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + Math.cos(dir) * 6, y + Math.sin(dir) * 6)
      c.stroke()
    }
  }
  const ball = (x, y, r, light, base, dark) => {
    c.fillStyle = '#02120e88'
    c.beginPath()
    c.arc(x + 2, y + 4, r, 0, TAU)
    c.fill()
    const g = c.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r)
    g.addColorStop(0, light)
    g.addColorStop(0.4, base)
    g.addColorStop(1, dark)
    c.fillStyle = g
    c.beginPath()
    c.arc(x, y, r, 0, TAU)
    c.fill()
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU + 0.05
    const r = 327 + Math.sin(i * 2.7) * 15
    bulb(c, Math.cos(a) * r, Math.sin(a) * r, 3, '#ffdf8f')
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.26
    const at = (d, r) => [Math.cos(a + d) * r, Math.sin(a + d) * r]
    if (i % 2) ball(...at(0, 330), 15, '#ffb3a8', '#c3182a', '#5c0713')
    else ball(...at(0, 330), 14, '#fff4c9', '#e6a62f', '#8a5410')
    ;[[0.075, 336], [0.1, 324], [-0.08, 322]].forEach(([d, r]) => ball(...at(d, r), 5.5, '#ff9c92', '#cf1f2e', '#6e0a16'))
  }
  // Bow, top centre
  c.translate(0, -326)
  const red = (x0, x1) => {
    const g = c.createLinearGradient(x0, -40, x1, 40)
    g.addColorStop(0, '#f0434c')
    g.addColorStop(0.5, '#b81626')
    g.addColorStop(1, '#6e0a16')
    return g
  }
  const shape = (d, fill) => {
    c.shadowColor = '#00140f99'
    c.shadowBlur = 8 * k
    c.shadowOffsetY = 4 * k
    c.fillStyle = fill
    c.fill(new Path2D(d))
    c.shadowColor = 'transparent'
    c.strokeStyle = '#f3b94a'
    c.lineWidth = 2
    c.stroke(new Path2D(d))
  }
  shape('M-6 4C-24 24 -40 44 -58 58L-44 60L-40 74C-20 54 -4 30 4 8Z', red(-60, 0))
  shape('M6 4C24 24 40 44 58 58L44 60L40 74C20 54 4 30 -4 8Z', red(0, 60))
  shape('M0 0C-26 -34 -66 -42 -78 -22C-88 -2 -74 26 -52 24C-32 22 -14 12 0 0Z', red(-80, 0))
  shape('M0 0C26 -34 66 -42 78 -22C88 -2 74 26 52 24C32 22 14 12 0 0Z', red(0, 80))
  c.fillStyle = '#5c0713aa'
  c.fill(new Path2D('M-8 0C-28 -16 -52 -22 -62 -12C-58 4 -34 8 -8 0Z'))
  c.fill(new Path2D('M8 0C28 -16 52 -22 62 -12C58 4 34 8 8 0Z'))
  shape('M-13 -13Q0 -19 13 -13Q18 0 13 13Q0 19 -13 13Q-18 0 -13 -13Z', red(-14, 14))
}
