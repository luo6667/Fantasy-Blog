import { useEffect, useRef, useState } from 'react'

export function useVisibleMotion<T extends HTMLElement>() {
  const [visible, setVisible] = useState(false)
  const scene = useRef<T>(null)

  useEffect(() => {
    let inView = false
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      setVisible(
        document.readyState === 'complete' &&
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
    if (scene.current) observer.observe(scene.current)
    window.addEventListener('load', update)
    document.addEventListener('visibilitychange', update)
    motionPreference.addEventListener('change', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('load', update)
      document.removeEventListener('visibilitychange', update)
      motionPreference.removeEventListener('change', update)
    }
  }, [])

  return [scene, visible] as const
}
