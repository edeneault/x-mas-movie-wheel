import type { Ref } from 'react'
import type { Movie } from './game'

// [slice, text]. An odd count would put two same-coloured slices together, so the last one differs.
const COLORS = [
  ['#0f4a36', '#fff8ea'],
  ['#fff3d9', '#5c0a15'],
  ['#c9202f', '#fff8ea'],
  ['#f0b23c', '#3d0a10'],
]
const colorOf = (movie: Movie, all: Movie[]) => {
  const i = all.indexOf(movie)
  return COLORS[(i === all.length - 1 && i % 4 === 0 ? 2 : i) % 4]
}

const R = 270
const at = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180
  return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`
}

/** One line, or two of similar length. */
const lines = (title: string) => {
  if (title.length < 15 || !title.includes(' ')) return [title]
  const words = title.split(' ')
  let best = [title]
  let bestLength = Infinity
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    const longest = Math.max(pair[0].length, pair[1].length)
    if (longest < bestLength) [best, bestLength] = [pair, longest]
  }
  return best
}

function Winner({ movie, all }: { movie: Movie; all: Movie[] }) {
  const [fill, ink] = colorOf(movie, all)
  const text = lines(movie.title)
  const size = Math.min(62, 640 / Math.max(...text.map((t) => t.length)))
  return (
    <>
      <circle r={R} fill={fill} />
      {text.map((line, i) => (
        <text key={line} y={-125 + (i - (text.length - 1) / 2) * size * 1.05} fill={ink} fontSize={size} textAnchor="middle" dominantBaseline="central">
          {line}
        </text>
      ))}
    </>
  )
}

const BULBS = Array.from({ length: 30 }, (_, i) => i * 12)

type Props = {
  movies: Movie[]
  all: Movie[]
  /** The movie just landed on, and how much of its slice is left (1 to 0). */
  leaving: { id: string; size: number } | null
  spinning: boolean
  won: boolean
  /** Shown only as a slightly golden star, so nobody else notices. */
  cheat: boolean
  onStarTap: () => void
  discRef: Ref<SVGGElement>
}

export function Wheel({ movies, all, leaving, spinning, won, cheat, onStarTap, discRef }: Props) {
  const weight = (m: Movie) => (m.id === leaving?.id ? leaving.size : 1)
  const total = movies.reduce((sum, m) => sum + weight(m), 0)
  let start = 0

  return (
    <svg
      className={`wheel ${spinning ? 'spinning' : ''} ${won ? 'won' : ''}`}
      viewBox="-312 -312 640 624"
      role="img"
      aria-label={`Wheel with ${movies.length} ${movies.length === 1 ? 'movie' : 'movies'}`}
    >
      <circle r="308" fill="#5c0a15" />
      <circle r="303" fill="#e0a030" />
      <circle r="299" fill="#f0b23c" />
      <circle r="276" fill="#5c0a15" />
      <g ref={discRef}>
        {won && <Winner movie={movies[0]} all={all} />}
        {!won && movies.map((movie) => {
          const sweep = Math.min(359.9, (360 * weight(movie)) / total)
          const from = start
          start += sweep
          const [fill, ink] = colorOf(movie, all)
          const text = lines(movie.title)
          const longest = Math.max(...text.map((t) => t.length))
          const size = Math.min(movies.length > 8 ? 21 : 26, 330 / longest)
          return (
            <g key={movie.id} opacity={movie.id === leaving?.id ? 0.35 + 0.65 * leaving.size : 1}>
              <path
                d={`M0 0L${at(from, R)}A${R} ${R} 0 ${sweep > 180 ? 1 : 0} 1 ${at(from + sweep, R)}Z`}
                fill={fill}
                stroke="#5c0a15"
                strokeWidth="2.5"
              />
              {(movie.id !== leaving?.id || leaving.size > 0.8) && (
                <text
                  transform={`rotate(${from + sweep / 2})`}
                  fill={ink}
                  fontSize={size}
                  textAnchor="end"
                  dominantBaseline="central"
                >
                  {text.map((line, i) => (
                    <tspan key={line} x={R - 14} y={(i - (text.length - 1) / 2) * size * 1.05}>
                      {line}
                    </tspan>
                  ))}
                </text>
              )}
            </g>
          )
        })}
      </g>
      {BULBS.map((deg, i) => (
        <g key={deg} transform={`rotate(${deg + 6}) translate(287.5)`}>
          <circle r="7.5" fill="#b87716" />
          <circle className={i % 2 ? 'bulb odd' : 'bulb'} r="5.5" fill="#fffdf2" />
        </g>
      ))}
      <g className="hub" onPointerDown={onStarTap}>
        <circle r="50" fill="#5c0a15" />
        <circle r="45" fill="#f0b23c" />
        <path
          d={`M${Array.from({ length: 10 }, (_, i) => at(i * 36 - 90, i % 2 ? 15 : 36)).join('L')}Z`}
          className="star"
          fill={cheat ? '#ffe08a' : '#fff8ea'}
          stroke="#c98a1c"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>
      <path d="M252 0L318 -25Q327 0 318 25Z" fill="#fff8ea" stroke="#5c0a15" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  )
}
