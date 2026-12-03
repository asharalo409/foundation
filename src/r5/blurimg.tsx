import { useEffect, useRef } from 'react'

export default function BlurImg({ src, alt, className, style }: any) {
  const ref = useRef<HTMLImageElement | null>(null)
  useEffect(() => {
    const img = ref.current
    if (img && img.complete && img.naturalWidth > 0) img.classList.add('loaded')
  }, [src])
  return (
    <img ref={ref} src={src} alt={alt || ''} loading="lazy" decoding="async"
      className={'blur-up ' + (className || '')} style={style}
      onLoad={(e: any) => e.currentTarget.classList.add('loaded')} />
  )
}
