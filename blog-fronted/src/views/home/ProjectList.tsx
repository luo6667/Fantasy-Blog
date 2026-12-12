import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { openSourceApi } from '@/lib/api'

import ProjectCard from './ProjectCard'

const filters = [
  ['', '全部'],
  ['merged', 'Merged'],
  ['open', 'Open'],
  ['closed', 'Closed'],
] as const

export default function ProjectList() {
  const [status, setStatus] = useState('')
  const query = useInfiniteQuery({
    queryKey: ['open-source', status],
    queryFn: ({ pageParam, signal }) => openSourceApi.list(pageParam, status, signal),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.more ? pages.length + 1 : undefined),
    retry: false,
    gcTime: 0,
  })
  const projects = query.data?.pages.flatMap((page) => page.items) ?? []
  return (
    <>
      <div className="flex flex-wrap gap-x-4 px-5 py-3 text-sm">
        {filters.map(([key, label]) => (
          <button
            key={key}
            aria-pressed={status === key}
            className="cursor-pointer py-1 text-text-muted aria-pressed:font-bold aria-pressed:text-accent"
            onClick={() => { setStatus(key); }}
          >
            {label}
          </button>
        ))}
      </div>
      <div key={status} className="grid gap-3 overflow-y-auto overscroll-contain px-4 pb-4">
        {query.isPending && <p role="status">正在加载项目…</p>}
        {projects.map((project) => (
          <ProjectCard key={project.repo} project={project} />
        ))}
        {query.isError ? (
          <button
            className="cursor-pointer py-3 text-accent"
            onClick={() =>
              void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())
            }
          >
            读取失败，点击重试
          </button>
        ) : query.hasNextPage ? (
          <button
            className="cursor-pointer py-3 text-accent"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? '加载中…' : '加载更多 ↓'}
          </button>
        ) : (
          query.isSuccess && !projects.length && <p role="status">暂无符合条件的项目</p>
        )}
      </div>
    </>
  )
}
