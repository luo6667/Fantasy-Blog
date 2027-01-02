'use client'

import dynamic from 'next/dynamic'

import { useAuth } from '@/hooks/useAuth'

const ArticleAdminControls = dynamic(() => import('./ArticleAdminControls'), { ssr: false })

export default function ArticleAdminActions({ id }: { id: string }) {
  const { isAdmin } = useAuth()
  return isAdmin ? <ArticleAdminControls id={id} /> : null
}
