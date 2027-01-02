'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

import QueryProvider from '@/components/providers/QueryProvider'
import { useDeleteArticleMutation } from '@/hooks/queries/useArticleQueries'

export default function ArticleAdminControls({ id }: { id: string }) {
  return <QueryProvider><Actions id={id} /></QueryProvider>
}

function Actions({ id }: { id: string }) {
  const router = useRouter()
  const deletion = useDeleteArticleMutation()


  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Link href={`/admin/edit/${id}`} prefetch={false} className="rounded-md border border-[var(--color-border)] px-3 py-1 transition-colors hover:border-accent hover:text-accent">
        编辑
      </Link>
      <button
        type="button"
        className="cursor-pointer rounded-md px-3 py-1 text-red-500 transition-colors hover:bg-red-500/10 disabled:opacity-60"
        disabled={deletion.isPending}
        onClick={() => {
          if (!window.confirm('确定删除这篇文章吗？此操作不可恢复。')) return
          deletion.mutate(id, { onSuccess: () => { router.push('/blog') } })
        }}
      >
        删除
      </button>
      {deletion.error && <span role="alert" className="text-red-500">{deletion.error.message}</span>}
    </div>
  )
}
