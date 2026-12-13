import { useEffect, useRef, useState } from 'react'

export function useVisibleMotion<T extends HTMLElement>() {
  const [visible, setVisible] = useState(false)
  const scene = useRef<T>(null)

  useEffect(() => {
    let inView = false
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      setVisible(inView && !document.hidden && !motionPreference.matches)
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry?.isIntersecting ?? false
      update()
    })
    if (scene.current) observer.observe(scene.current)
    document.addEventListener('visibilitychange', update)
    motionPreference.addEventListener('change', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
      motionPreference.removeEventListener('change', update)
    }
  }, [])

  return [scene, visible] as const
}
