'use client'

import { usePathname, useRouter } from 'next/navigation'
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react'

import { NAV_TABS } from '@/constants/nav'

import styles from './Terminal.module.css'

type Phase = 'loading' | 'slow' | 'done' | 'offline'
const NavigationTarget = createContext('')

export function useNavigationTarget() {
  return useContext(NavigationTarget)
}

function isPublicTarget(url: URL | HTMLAnchorElement, current: string) {
  return (
    url.origin === location.origin &&
    url.pathname !== current &&
    NAV_TABS.some(({ to }) => url.pathname === to || url.pathname.startsWith(to + '/'))
  )
}

function scheduleFeedback(update: (phase: Phase) => void) {
  const show = window.setTimeout(() => {
    update('loading')
  }, 151)
  const slow = window.setTimeout(() => {
    update('slow')
  }, 3001)
  return () => {
    window.clearTimeout(show)
    window.clearTimeout(slow)
  }
}

function Terminal({
  phase,
  fullscreen = false,
}: {
  phase: 'loading' | 'slow' | 'done'
  fullscreen?: boolean
}) {
  const slow = phase === 'slow'
  return (
    <div className={styles.screen} data-fullscreen={fullscreen} data-done={phase === 'done'} role="status">
      <span className="sr-only">
        {slow ? '加载时间较长，请稍候…' : phase === 'done' ? '加载完成' : '正在加载页面'}
      </span>
      <div className={styles.terminal} aria-hidden="true">
        <div className={styles.line}>
          <span className="text-accent">&gt; </span>
          <span className={styles.typing}>Hello, World</span>
          <span className={styles.cursor}>_</span>
        </div>
        <div className={styles.caption}>
          Initializing Fantasy<span>.</span>
          <span>.</span>
          <span>.</span>
        </div>
        <div className={styles.track}>
          <div />
        </div>
        <p className="mt-4 h-6 font-sans text-sm text-text-secondary">
          {slow && '加载时间较长，请稍候…'}
        </p>
      </div>
    </div>
  )
}

export function RetryMessage({ retry, pending = false }: { retry: () => void; pending?: boolean }) {
  const [phase, setPhase] = useState<Phase | null>(null)
  useEffect(() => {
    if (pending) return scheduleFeedback(setPhase)
  }, [pending])
  if (pending && (phase === 'loading' || phase === 'slow')) return <Terminal phase={phase} />
  return (
    <div className="flex min-h-[70svh] flex-col items-center justify-center gap-5 px-6 text-center">
      <p role="alert" data-navigation-error>页面加载失败，请检查网络后重试</p>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setPhase(null)
          retry()
        }}
        className="cursor-pointer rounded-md bg-accent px-5 py-2 text-sm text-[var(--color-on-accent)] disabled:opacity-60"
      >
        {pending ? '正在重试…' : '重新加载'}
      </button>
    </div>
  )
}

export default function NavigationFeedback({
  children,
  header,
}: {
  children: ReactNode
  header?: ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [phase, setPhase] = useState<Phase | null>(null)
  const [pendingPath, setPendingPath] = useState('')
  const target = useRef('')
  const content = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancel: (() => void) | undefined
    let highlight: number
    let finish: number
    let timeout: number
    function clear() {
      cancel?.()
      window.clearTimeout(timeout)
      window.clearTimeout(highlight)
      window.clearTimeout(finish)
    }

    // 公开路由不再提前提交共享骨架。新页面提交时，旧计时器已由清理函数撤销。
    if (target.current) {
      target.current = ''
      finish = window.setTimeout(() => {
        setPendingPath('')
        // 服务端错误边界也会提交目标地址，失败时不播报“加载完成”。
        if (content.current?.querySelector('[data-navigation-error]')) {
          setPhase(null)
          return
        }
        setPhase((current) => (current === 'loading' || current === 'slow' ? 'done' : null))
        finish = window.setTimeout(() => {
          setPhase(null)
        }, 150)
      }, 0)
    }

    function start(event: Event) {
      const url = new URL((event as CustomEvent<string>).detail, location.href)
      clear()
      target.current = ''
      // 跳出路由自身的 React transition，等待期间也能立即更新高亮。
      highlight = window.setTimeout(() => {
        setPendingPath(target.current ? url.pathname : '')
        setPhase(null)
      }, 0)
      if (!isPublicTarget(url, pathname)) {
        return
      }
      target.current = url.pathname + url.search + url.hash
      cancel = scheduleFeedback(setPhase)
      if (pathname === '/') timeout = window.setTimeout(failPending, 15000)
    }

    function failPending() {
      if (!target.current) return
      clear()
      setPhase('offline')
    }

    // 已离线时阻止框架回退为整页网络错误，保留原始链接以便重试。
    function offline(event: MouseEvent) {
      if (
        navigator.onLine ||
        event.defaultPrevented ||
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target ||
        link.hasAttribute('download') ||
        link.rel === 'next' ||
        !isPublicTarget(link, pathname)
      )
        return
      event.preventDefault()
      clear()
      target.current = link.pathname + link.search + link.hash
      setPendingPath(link.pathname)
      setPhase('offline')
    }

    window.addEventListener('fantasy:navigate', start)
    document.addEventListener('click', offline, true)
    if (pathname === '/') window.addEventListener('offline', failPending)
    return () => {
      clear()
      window.removeEventListener('fantasy:navigate', start)
      document.removeEventListener('click', offline, true)
      window.removeEventListener('offline', failPending)
    }
  }, [pathname])

  const busy = phase === 'loading' || phase === 'slow'
  return (
    <>
      {header && <NavigationTarget.Provider value={pendingPath}>{header}</NavigationTarget.Provider>}
      <div ref={content} inert={busy || phase === 'offline'} aria-busy={busy}>
        {children}
      </div>
      {(phase === 'loading' || phase === 'slow' || phase === 'done') && (
        <Terminal phase={phase} fullscreen={pathname === '/'} />
      )}
      {phase === 'offline' && (
        <div className={styles.screen} data-fullscreen={pathname === '/'}>
          <RetryMessage
            retry={() => {
              if (navigator.onLine) router.push(target.current)
            }}
          />
        </div>
      )}
    </>
  )
}
