import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { openSourceApi } from '@/lib/api'

import ProjectCard from './ProjectCard'

const filters = [
  ['', '全部'],
  ['merged', 'Merged'],
  ['open', 'Open'],
  ['closed', 'Closed'],
] as const

const pageButton =
  'size-8 cursor-pointer rounded-md text-sm text-text-secondary hover:bg-accent/10 disabled:cursor-default disabled:opacity-40 focus-visible:outline-accent'

export default function ProjectList() {
  const [status, setStatus] = useState('')
  return (
    <>
      <div className="flex shrink-0 gap-4 border-b border-[var(--color-border)] px-4 text-sm sm:gap-6 sm:px-6">
        {filters.map(([key, label]) => (
          <button
            key={key}
            aria-pressed={status === key}
            className="cursor-pointer border-b-2 border-transparent py-2 text-text-secondary outline-none hover:text-accent focus-visible:outline-2 focus-visible:outline-accent aria-pressed:border-accent aria-pressed:font-bold aria-pressed:text-accent"
            onClick={() => {
              setStatus(key)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <ProjectPages key={status} status={status} />
    </>
  )
}

function ProjectPages({ status }: { status: string }) {
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['open-source', status, page],
    queryFn: ({ signal }) => openSourceApi.list(page, status, signal),
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 60_000,
  })
  const data = query.data
  const pages = data ? Math.ceil(data.total / data.pageSize) : 0
  const start = Math.max(1, Math.min(page - 1, pages - 2))
  const pending = query.isPlaceholderData
  return (
    <>
      <div
        key={pending ? 'pending' : page}
        aria-busy={query.isFetching}
        className="scrollbar-slim min-h-0 overflow-y-auto overscroll-contain px-3 py-3 sm:px-6"
      >
        {query.isPending && (
          <p role="status" className="py-12 text-center text-text-muted">
            正在加载项目…
          </p>
        )}
        {query.isError && (
          <div className="flex justify-center gap-4 py-10 text-accent">
            <button className="cursor-pointer" onClick={() => void query.refetch()}>
              读取失败，点击重试
            </button>
            {page > 1 && (
              <button
                className="cursor-pointer"
                onClick={() => {
                  setPage(1)
                }}
              >
                返回首页
              </button>
            )}
          </div>
        )}
        {data &&
          (data.items.length ? (
            <div
              className={`grid grid-cols-1 gap-3 min-[840px]:grid-cols-2 ${pending ? 'opacity-60' : ''}`}
            >
              {data.items.map((project) => (
                <ProjectCard key={project.repo} project={project} variant="grid" />
              ))}
            </div>
          ) : (
            <p role="status" className="py-10 text-center text-text-muted">
              暂无符合条件的项目
            </p>
          ))}
      </div>
      {data && (
        <div className="flex shrink-0 items-center justify-between gap-1 border-t border-[var(--color-border)] px-3 py-2 sm:px-6">
          <span role="status" className="text-xs text-text-muted">
            {pending ? (
              '加载中…'
            ) : (
              <>
                共 {data.total} 个项目<span className="sr-only">，第 {page} 页</span>
              </>
            )}
          </span>
          {(pages > 1 || page > 1) && (
            <nav aria-label="贡献分页" className="flex gap-0.5 sm:gap-1">
              <button
                className={pageButton}
                aria-label="上一页"
                disabled={page <= 1 || pending}
                onClick={() => {
                  setPage(page - 1)
                }}
              >
                ‹
              </button>
              {Array.from({ length: Math.min(3, pages) }, (_, i) => start + i).map((n) => (
                <button
                  key={n}
                  disabled={pending}
                  aria-current={page === n ? 'page' : undefined}
                  className={`${pageButton} aria-[current=page]:bg-accent aria-[current=page]:text-[var(--color-on-accent)]`}
                  onClick={() => {
                    setPage(n)
                  }}
                >
                  {n}
                </button>
              ))}
              <button
                className={pageButton}
                aria-label="下一页"
                disabled={page >= pages || pending}
                onClick={() => {
                  setPage(page + 1)
                }}
              >
                ›
              </button>
            </nav>
          )}
        </div>
      )}
    </>
  )
}
