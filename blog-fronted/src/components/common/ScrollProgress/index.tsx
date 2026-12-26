'use client'

import { useEffect, useRef } from 'react'

import styles from './ScrollProgress.module.css'

export default function ScrollProgress() {
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (CSS.supports('animation-timeline: scroll()')) return
    function update() {
      const documentHeight = document.documentElement.scrollHeight - window.innerHeight
      const progress = documentHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / documentHeight)) : 0
      if (bar.current) bar.current.style.transform = `scaleX(${String(progress)})`
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  return (
    <div
      ref={bar}
      className={`pointer-events-none fixed inset-x-0 top-0 z-[1000] h-[3px] origin-left bg-accent ${styles.bar ?? ''}`}
      aria-hidden="true"
    />
  )
}
