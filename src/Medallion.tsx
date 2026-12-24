import { useId } from 'react'
import photo from './hub.jpg'

/** The round picture in the middle of the wheel and on top of the winner's sign. Radius 58. */
export function Medallion() {
  const clip = useId()
  return (
    <>
      <clipPath id={clip}><circle r="58" /></clipPath>
      <image href={photo} x="-58" y="-58" width="116" height="116" clipPath={`url(#${clip})`} />
    </>
  )
}
