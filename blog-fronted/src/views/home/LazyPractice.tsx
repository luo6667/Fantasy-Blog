'use client'

import { lazy, Suspense, useEffect, useRef, useState } from 'react'

const Practice = lazy(() => import('./Practice'))

export default function LazyPractice() {
  const section = useRef<HTMLDivElement>(null)
  const [nearby, setNearby] = useState(false)

  useEffect(() => {
    const target = section.current
    if (!target) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return
      observer.disconnect()
      setNearby(true)
    }, { rootMargin: '120px 0px' })
    observer.observe(target)
    return () => { observer.disconnect() }
  }, [])

  return (
    <div ref={section} id="home-contributions" className="min-h-44">
      {nearby && <Suspense fallback={null}><Practice /></Suspense>}
    </div>
  )
}
