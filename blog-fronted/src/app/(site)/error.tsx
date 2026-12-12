'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { RetryMessage } from './NavigationFeedback'

export default function SiteError({ reset }: { reset: () => void }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  function retry() {
    startTransition(() => {
      router.refresh()
      reset()
    })
  }
  return <RetryMessage pending={pending} retry={retry} />
}
