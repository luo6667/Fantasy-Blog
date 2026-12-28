import { useEffect, useState } from 'react'

import GitHubContributions from '@/components/common/GitHubContributions'
import { contributionApi } from '@/lib/api'
import type { ContributionsData } from '@/lib/contributions'

/**
 * Continuous Practice：持续创作
 *
 * GitHub 贡献图独占一整行，和作品、文章流分开，使每周节奏更容易被浏览。
 */
export default function Practice() {
  const [contributions, setContributions] = useState<ContributionsData | null>(null)

  useEffect(() => {
    const request = new AbortController()
    void contributionApi.get(AbortSignal.any([request.signal, AbortSignal.timeout(3500)]))
      .then(data => {
        if (!request.signal.aborted) setContributions(data)
      })
      .catch(() => {})
    return () => { request.abort() }
  }, [])

  return (
    <GitHubContributions
      data={contributions}
      className="min-w-0 w-full border-[var(--home-border)] bg-[var(--home-card)]"
    />
  )
}
