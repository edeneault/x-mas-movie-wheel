// Small synthesized sounds, so there are no audio files to load.
let ctx: AudioContext | null = null

/** Call from a click: browsers only allow sound to start from one. */
export const unlock = () => {
  try {
    ctx ??= new AudioContext()
    void ctx.resume()
  } catch {
    ctx = null
  }
}

const note = (freq: number, at: number, length: number, gain: number, type: OscillatorType) => {
  if (!ctx) return
  const t = ctx.currentTime + at
  const osc = ctx.createOscillator()
  const vol = ctx.createGain()
  osc.type = type
  osc.frequency.value = freq
  vol.gain.setValueAtTime(gain, t)
  vol.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(vol).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + length)
}

export const tick = () => note(1100, 0, 0.04, 0.12, 'triangle')

export const outSound = () => [440, 370, 294].forEach((f, i) => note(f, i * 0.13, 0.3, 0.16, 'triangle'))

export const winSound = () =>
  // Sleigh-bell sparkle over a rising arpeggio.
  [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => {
    note(f, i * 0.14, 0.7, 0.16, 'triangle')
    note(f * 4, i * 0.14, 0.18, 0.04, 'sine')
  })
