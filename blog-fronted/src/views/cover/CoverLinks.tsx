'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type ReactNode, useEffect, useRef } from 'react'

import SiteIcon from '@/components/common/SiteIcon'

const destinations = [
  { href: '/home', label: '进入主页' },
  { href: '/blog', label: '阅读博客' },
  { href: '/plan', label: '查看规划' },
]

const linkClass = 'group inline-flex rounded-md'
const buttonClass =
  'pointer-events-none inline-flex items-center gap-1.5 rounded-md border-[1.5px] border-accent/50 bg-transparent px-[1.125rem] py-2.5 font-[inherit] text-sm font-semibold text-white/80 backdrop-blur-sm transition-[transform,border-color,color,background,box-shadow] duration-[250ms] group-hover:border-accent group-hover:bg-accent group-hover:text-[var(--color-on-accent)] group-hover:shadow-lg group-hover:shadow-accent/30 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:scale-[1.04] motion-safe:group-active:scale-[0.94]'

function ButtonFace({ children }: { children: ReactNode }) {
  return <span className={buttonClass}>{children}</span>
}

export default function CoverLinks() {
  const router = useRouter()
  const timer = useRef<number | undefined>(undefined)

  function cancelHover() {
    window.clearTimeout(timer.current)
  }
  useEffect(() => cancelHover, [])

  useEffect(() => {
    const idleApi = window as Partial<Pick<Window, 'requestIdleCallback' | 'cancelIdleCallback'>>
    let idle: number | undefined
    function schedule() {
      idle = idleApi.requestIdleCallback?.(() => {
        const network = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
        if (!network || network.saveData || network.effectiveType !== '4g') return
        if (navigator.onLine && !document.hidden) router.prefetch('/home')
      })
    }
    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })
    return () => {
      window.removeEventListener('load', schedule)
      if (idle !== undefined) idleApi.cancelIdleCallback?.(idle)
    }
  }, [router])

  function prepare(href: string) {
    cancelHover()
    if (navigator.onLine && !document.hidden) router.prefetch(href)
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {destinations.map(({ href, label }) => (
        <Link
          key={href}
          className={linkClass}
          href={href}
          prefetch={false}
          onMouseEnter={() => {
            cancelHover()
            timer.current = window.setTimeout(() => { prepare(href) }, 100)
          }}
          onMouseLeave={cancelHover}
          onTouchStart={() => { prepare(href) }}
          onFocus={(event) => {
            if (event.currentTarget.matches(':focus-visible')) prepare(href)
          }}
          onClick={cancelHover}
        >
          <ButtonFace>{label}</ButtonFace>
        </Link>
      ))}
      <a className={linkClass} href="https://github.com/luo6667" target="_blank" rel="noreferrer">
        <ButtonFace><SiteIcon name="GitHub" /> GitHub</ButtonFace>
      </a>
    </div>
  )
}
