const STAR = `M${Array.from({ length: 10 }, (_, i) => {
  const a = (i * Math.PI) / 5 - Math.PI / 2
  const r = i % 2 ? 19 : 45
  return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`
}).join('L')}Z`

/** The round picture in the middle of the wheel and on top of the winner's sign. Radius 58. */
export function Medallion() {
  return (
    <>
      <circle r="58" fill="#9c1220" />
      <circle r="52" fill="none" stroke="#f6cc67" strokeWidth="1.5" strokeDasharray="1 7" strokeLinecap="round" />
      <path d={STAR} fill="#fff3c4" stroke="#e0a030" strokeWidth="4" strokeLinejoin="round" />
    </>
  )
}
