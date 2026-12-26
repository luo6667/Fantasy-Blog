'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { TOKEN_KEY } from '@/lib/tokenKey'

const visitorKey = 'blog_visitor_id'
let memoryId: string | undefined

function visitorId() {
  try {
    const stored = localStorage.getItem(visitorKey)
    if (
      stored &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(stored)
    ) {
      return stored
    }
    const id = crypto.randomUUID()
    localStorage.setItem(visitorKey, id)
    return id
  } catch {
    // 禁用存储时，在本次页面生命周期内复用同一标识。
    memoryId ??= crypto.randomUUID()
    return memoryId
  }
}

async function resolveVisitorId() {
  // 同时打开多个标签页时，串行完成首次 ID 分配。部分隐私模式会拒绝锁请求。
  if ('locks' in navigator) {
    try {
      return await navigator.locks.request(visitorKey, visitorId)
    } catch {
      return visitorId()
    }
  }
  return visitorId()
}

async function heartbeat(pageView: boolean) {
  const id = await resolveVisitorId()
  const headers = new Headers({ 'Content-Type': 'application/json' })
  try {
    const token = localStorage.getItem(TOKEN_KEY)
    if (token) headers.set('Authorization', `Bearer ${token}`)
  } catch {
    // 存储不可用时仍可匿名上报。
  }
  await fetch('/api/visitors/heartbeat', {
    method: 'POST',
    headers,
    body: JSON.stringify({ visitorId: id, pageView }),
    signal: AbortSignal.timeout(10000),
  })
}

export default function VisitorHeartbeat() {
  const pathname = usePathname()
  const admin = pathname === '/admin' || pathname.startsWith('/admin/')

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || admin) return
    let timer: number | undefined
    let paintFrame = 0
    let sendFrame = 0
    let pageViewPending = true
    function send() {
      if (document.visibilityState !== 'visible') return
      const pageView = pageViewPending
      pageViewPending = false
      void heartbeat(pageView).catch(() => {
        // 统计不可用时等待下一次心跳。
      })
    }
    function sync() {
      window.clearInterval(timer)
      window.cancelAnimationFrame(paintFrame)
      window.cancelAnimationFrame(sendFrame)
      if (document.visibilityState === 'visible') {
        paintFrame = window.requestAnimationFrame(() => {
          sendFrame = window.requestAnimationFrame(() => {
            send()
            timer = window.setInterval(send, 30000)
          })
        })
      }
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.clearInterval(timer)
      window.cancelAnimationFrame(paintFrame)
      window.cancelAnimationFrame(sendFrame)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [admin, pathname])
  return null
}
