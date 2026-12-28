const art = {
  home: { width: 850, height: 327, small: 450, size: '(min-width: 1024px) 525px, (min-width: 768px) 52vw, 92vw' },
  blog: { width: 716, height: 277, small: 420, size: '(min-width: 640px) 535px, 90vw' },
  plan: { width: 810, height: 218, small: 440, size: '(min-width: 640px) 565px, 90vw' },
  about: { width: 827, height: 191, small: 440, size: '(min-width: 640px) 565px, 90vw' },
  brand: { width: 255, height: 84, small: 128, size: '(min-width: 1245px) 112px, (min-width: 980px) 9vw, 88px' },
} as const

type Art = keyof typeof art

export default function PaperTitleArt({ name, lazy = false }: { name: Art; lazy?: boolean }) {
  const { width, height, small, size } = art[name]
  const base = `/images/hero-lettering/${name}`
  const desktop = String(width)
  const mobile = String(small)

  // The variants are generated once, so cold visits can load them as static files.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt=""
      aria-hidden="true"
      className={`paper-title-art paper-title-art-${name}`}
      src={`${base}-${desktop}.webp`}
      srcSet={`${base}-${mobile}.webp ${mobile}w, ${base}-${desktop}.webp ${desktop}w`}
      sizes={size}
      width={width}
      height={height}
      loading={lazy ? 'lazy' : 'eager'}
      fetchPriority={lazy || name === 'brand' ? 'auto' : 'high'}
      decoding="async"
    />
  )
}
