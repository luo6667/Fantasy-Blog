import { useEffect, useRef, useState } from 'react'

import type { OpenProject } from '@/lib/api'

import GitBranches from './GitBranches'

const languages: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#e4ba26',
  Go: '#00a4c0',
  Rust: '#cb7244',
  Python: '#3776ab',
  Vue: '#42b883',
  Java: '#b07219',
  'C++': '#db4982',
}
const states = {
  merged: ['已合并', 'text-[#316b48] dark:text-success'],
  open: ['待合并', 'text-accent'],
  closed: ['已关闭', 'text-text-muted'],
}
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

export default function ProjectCard({
  project,
  variant = 'dialog',
  onRead,
}: {
  project: OpenProject
  variant?: 'lead' | 'wide' | 'row' | 'dialog'
  onRead?: (project: OpenProject) => void
}) {
  const { repo, language, intro, stars, status, pr } = project
  const [owner, name] = repo.split('/')
  const href = 'https://github.com/' + repo
  const desc = useRef<HTMLParagraphElement>(null)
  const [clipped, setClipped] = useState(false)
  useEffect(() => {
    const el = desc.current
    if (!el || !onRead) return
    const observer = new ResizeObserver(() => {
      setClipped(el.scrollHeight > el.clientHeight + 1)
    })
    observer.observe(el)
    return () => {
      observer.disconnect()
    }
  }, [onRead, intro])

  const lead = variant === 'lead' || variant === 'wide'
  const row = variant === 'row'
  const title = (
    <h3
      className={`min-w-0 font-bold leading-tight tracking-tight [overflow-wrap:anywhere] ${lead ? 'text-[2rem]' : row ? 'text-xl' : 'mt-2 text-[1.55rem]'}`}
    >
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className={lead ? 'hover:underline' : 'hover:text-accent'}
      >
        {row && (
          <span className="text-sm font-normal tracking-normal text-text-muted">{owner} / </span>
        )}
        {name}
        <span aria-hidden="true" className="ml-1.5 text-sm opacity-75">
          ↗
        </span>
      </a>
    </h3>
  )
  const layout = lead
    ? 'relative justify-between overflow-hidden rounded-md bg-[#153faa] p-6 text-white'
    : row
      ? 'flex-1 justify-center py-3'
      : 'rounded-md border border-[var(--color-border)] bg-surface p-5 md:p-6'
  return (
    <article
      data-layout={variant}
      className={`flex min-w-0 flex-col ${layout} ${variant === 'wide' ? 'md:pr-[48%] md:gap-3' : ''}`}
    >
      <div className="flex items-center justify-between gap-3 text-sm">
        {row ? (
          title
        ) : (
          <span className={`[overflow-wrap:anywhere] ${lead ? 'font-medium' : 'text-text-muted'}`}>
            {owner}
          </span>
        )}
        <span
          className={`shrink-0 font-semibold tabular-nums ${lead ? 'text-xl' : 'text-base'}`}
          title={String(stars) + ' Stars'}
        >
          <span className="sr-only">仓库星标 </span>
          <span className="mr-1 text-[#e6a123]" aria-hidden="true">
            ★
          </span>
          {compact.format(stars).toLowerCase()}
        </span>
      </div>
      {lead && <GitBranches />}
      {!row && title}
      <p
        ref={desc}
        className={`mt-1.5 leading-relaxed [overflow-wrap:anywhere] ${lead ? 'text-[.86rem] text-white/95' : 'text-sm text-text-secondary'} ${onRead ? 'line-clamp-3' : ''}`}
      >
        {intro}
      </p>
      {onRead && clipped && (
        <button
          className={`mt-1 cursor-pointer self-start text-sm underline ${lead ? 'text-white' : 'text-accent'}`}
          aria-haspopup="dialog"
          onClick={() => {
            onRead(project)
          }}
        >
          查看完整简介
        </button>
      )}
      <div
        className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[.78rem] font-medium ${row ? 'pt-2' : 'mt-4 border-t pt-3'} ${lead ? 'border-white/30' : 'border-[var(--color-border)]'}`}
      >
        {language && (
          <p
            className={`flex items-center gap-1.5 [overflow-wrap:anywhere] ${lead ? 'text-white' : 'text-text-muted'}`}
          >
            <span
              className="size-2 rounded-full"
              style={{
                backgroundColor: lead ? '#9cd8ff' : (languages[language] ?? 'var(--color-accent)'),
              }}
            />
            {language}
          </p>
        )}
        <span
          className={
            lead ? (status === 'merged' ? 'text-[#b0ffcd]' : 'text-white') : states[status][1]
          }
        >
          {states[status][0]}
        </span>
        <a
          href={href + '/pull/' + pr}
          target="_blank"
          rel="noreferrer"
          aria-label={`查看 ${repo} 的 PR`}
          className={`ml-auto whitespace-nowrap py-1 hover:underline ${lead ? 'text-white' : 'text-accent'}`}
        >
          查看 PR ↗
        </a>
      </div>
    </article>
  )
}
