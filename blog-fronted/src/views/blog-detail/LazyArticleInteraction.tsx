'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'

function PendingComments() {
  return <div id="comments" className="min-h-32 scroll-mt-20" aria-hidden="true" />
}

const ArticleInteraction = dynamic(() => import('./ArticleInteraction'), {
  ssr: false,
  loading: PendingComments,
})

export default function LazyArticleInteraction({ articleID }: { articleID: string }) {
  const section = useRef<HTMLDivElement>(null)
  const [nearby, setNearby] = useState(false)

  useEffect(() => {
    const target = section.current
    if (!target) return

    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer.disconnect()
      setNearby(true)
    }, { rootMargin: '200px 0px' })
    function openLinkedComments() {
      if (window.location.hash !== '#comments' && !new URLSearchParams(window.location.search).has('commentLogin')) return
      observer.disconnect()
      setNearby(true)
    }
    observer.observe(target)
    openLinkedComments()
    window.addEventListener('hashchange', openLinkedComments)
    return () => {
      observer.disconnect()
      window.removeEventListener('hashchange', openLinkedComments)
    }
  }, [])

  return <div ref={section}>{nearby ? <ArticleInteraction articleID={articleID} /> : <PendingComments />}</div>
}
