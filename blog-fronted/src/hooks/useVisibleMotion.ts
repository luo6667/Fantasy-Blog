import { useEffect, useRef, useState } from 'react'

export function useVisibleMotion<T extends HTMLElement>(maxLoadWait?: number) {
  const [visible, setVisible] = useState(false)
  const scene = useRef<T>(null)

  useEffect(() => {
    let inView = false
    let waitElapsed = false
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      setVisible(
        (document.readyState === 'complete' || waitElapsed) &&
          inView &&
          !document.hidden &&
          !motionPreference.matches,
      )
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = (entry?.intersectionRatio ?? 0) >= 0.25
        update()
      },
      { threshold: 0.25 },
    )
    const timeout = maxLoadWait === undefined ? undefined : window.setTimeout(() => {
      waitElapsed = true
      update()
    }, maxLoadWait)
    if (scene.current) observer.observe(scene.current)
    window.addEventListener('load', update)
    document.addEventListener('visibilitychange', update)
    motionPreference.addEventListener('change', update)
    return () => {
      observer.disconnect()
      window.clearTimeout(timeout)
      window.removeEventListener('load', update)
      document.removeEventListener('visibilitychange', update)
      motionPreference.removeEventListener('change', update)
    }
  }, [maxLoadWait])

  return [scene, visible] as const
}
