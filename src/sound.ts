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

/** A roll that swells for `seconds`, ending on a thump. */
export const drumRoll = (seconds: number) => {
  const hits = Math.round(seconds * 22)
  for (let i = 0; i < hits; i++) {
    const swell = i / hits
    note(105 + 25 * (i % 2) + 20 * swell, (i / hits) * seconds, 0.09, 0.03 + 0.15 * swell, 'triangle')
  }
  note(62, seconds, 0.7, 0.35, 'sine')
}

export const winSound = () => {
  // A brass-like fanfare, then sleigh bells.
  const chord = (at: number, length: number, notes: number[]) =>
    notes.forEach((f) => {
      note(f, at, length, 0.05, 'sawtooth')
      note(f, at, length, 0.09, 'triangle')
    })
  chord(0, 0.2, [392, 494, 587])
  chord(0.18, 0.2, [392, 494, 587])
  chord(0.36, 0.2, [392, 494, 587])
  chord(0.54, 0.55, [523, 659, 784])
  chord(0.98, 0.3, [440, 587, 698])
  chord(1.24, 1.6, [523, 659, 784, 1047])
  for (let i = 0; i < 22; i++) {
    note(i % 2 ? 3136 : 2637, 1.24 + i * 0.13, 0.12, 0.035, 'sine')
    note(4186, 1.24 + i * 0.13, 0.08, 0.02, 'square')
  }
}
