import type { Ref } from 'react'
import type { Movie } from './game'
import wreath from './art/wreath.webp'
import { Medallion } from './Medallion'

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
  const size = Math.min(58, 560 / Math.max(...text.map((t) => t.length)))
  return (
    <>
      <circle r={R} fill={fill} />
      {text.map((line, i) => (
        <text key={line} y={-150 + (i - (text.length - 1) / 2) * size * 1.05} fill={ink} fontSize={size} textAnchor="middle" dominantBaseline="central">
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
  /** Shown only as a paler ring around the middle, so nobody else notices. */
  cheat: boolean
  onHubTap: () => void
  discRef: Ref<SVGGElement>
}

export function Wheel({ movies, all, leaving, spinning, won, cheat, onHubTap, discRef }: Props) {
  const weight = (m: Movie) => (m.id === leaving?.id ? leaving.size : 1)
  const total = movies.reduce((sum, m) => sum + weight(m), 0)
  let start = 0

  return (
    <svg
      className={`wheel ${spinning ? 'spinning' : ''} ${won ? 'won' : ''}`}
      viewBox="-352 -362 704 712"
      role="img"
      aria-label={`Wheel with ${movies.length} ${movies.length === 1 ? 'movie' : 'movies'}`}
    >
      <defs>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0b5" />
          <stop offset=".3" stopColor="#efb23e" />
          <stop offset=".55" stopColor="#c98620" />
          <stop offset=".75" stopColor="#f6cc67" />
          <stop offset="1" stopColor="#a5661a" />
        </linearGradient>
        <radialGradient id="shade">
          <stop offset=".2" stopColor="#1a0306" stopOpacity=".34" />
          <stop offset=".45" stopColor="#1a0306" stopOpacity="0" />
          <stop offset=".88" stopColor="#1a0306" stopOpacity="0" />
          <stop offset="1" stopColor="#1a0306" stopOpacity=".38" />
        </radialGradient>
      </defs>
      <circle r="318" fill="#04211a" />
      <image href={wreath} x="-380" y="-380" width="760" height="760" />
      <circle r="306" fill="#4a0810" />
      <circle r="302" fill="url(#gold)" />
      <circle r="275" fill="#4a0810" />
      <g ref={discRef}>
        {won && <Winner movie={movies[0]} all={all} />}
        {!won && movies.map((movie) => {
          const sweep = Math.min(359.9, (360 * weight(movie)) / total)
          const from = start
          start += sweep
          const [fill, ink] = colorOf(movie, all)
          const text = lines(movie.title)
          const longest = Math.max(...text.map((t) => t.length))
          const size = Math.min(movies.length > 8 ? 21 : 26, 320 / longest)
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
                    <tspan key={line} x={R - 17} y={(i - (text.length - 1) / 2) * size * 1.05}>
                      {line}
                    </tspan>
                  ))}
                </text>
              )}
            </g>
          )
        })}
      </g>
      <circle r={R} fill="url(#shade)" pointerEvents="none" />
      {BULBS.map((deg, i) => (
        <g key={deg} transform={`rotate(${deg + 6}) translate(287.5)`}>
          <circle r="7.5" fill="#8a5312" />
          <circle className={i % 2 ? 'bulb odd' : 'bulb'} r="5.5" fill="#fffdf2" />
        </g>
      ))}
      <g className="hub" onPointerDown={onHubTap}>
        <circle r="69" fill="#4a0810" />
        <circle className="ring" r="64" fill={cheat ? '#fff8dc' : 'url(#gold)'} />
        <Medallion />
      </g>
      <path d="M262 0L326 -30Q338 0 326 30Z" fill="#fff8ea" stroke="#9c1220" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  )
}
