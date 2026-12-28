import { useEffect, useRef, useState } from 'react'

import SiteIcon from '@/components/common/SiteIcon';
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
  merged: ['Merged', 'text-success'],
  open: ['Open', 'text-accent'],
  closed: ['Closed', 'text-text-muted'],
}
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

export default function ProjectCard({
  project,
  variant = 'dialog',
  onRead,
}: {
  project: OpenProject
  variant?: 'lead' | 'wide' | 'pair' | 'row' | 'dialog' | 'grid'
  onRead?: (project: OpenProject) => void
}) {
  const { repo, language, intro, stars, status, pr } = project
  const [owner, name] = repo.split('/')
  const href = 'https://github.com/' + repo
  const desc = useRef<HTMLParagraphElement>(null)
  const [clipped, setClipped] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const grid = variant === 'grid'
  useEffect(() => {
    const el = desc.current
    if (!el || (!onRead && !grid) || expanded) return
    const observer = new ResizeObserver(() => {
      setClipped(el.scrollHeight > el.clientHeight + 1)
    })
    observer.observe(el)
    return () => {
      observer.disconnect()
    }
  }, [onRead, intro, grid, expanded])

  const lead = variant === 'lead' || variant === 'wide'
  const illustrated = lead || variant === 'pair'
  const row = variant === 'row'
  const title = (
    <h3
      className={`min-w-0 font-bold leading-tight tracking-tight [overflow-wrap:anywhere] ${illustrated ? 'text-[2rem]' : row || grid ? 'text-xl' : 'mt-2 text-[1.55rem]'}`}
    >
      {row && (
        <span className="text-sm font-normal tracking-normal text-text-muted">{owner} / </span>
      )}
      {name}
    </h3>
  )
  const layout = grid
    ? 'overflow-hidden rounded-lg border border-[var(--color-border)] bg-surface px-4 pb-1 transition-colors hover:border-accent/50'
    : lead
      ? 'relative overflow-hidden rounded-xl border border-[var(--color-border)] bg-surface p-6'
      : variant === 'pair'
        ? 'overflow-hidden rounded-md bg-surface p-6 ring-1 ring-inset ring-[var(--color-border)]'
        : row
          ? 'flex-1 justify-center py-3'
          : 'rounded-md border border-[var(--color-border)] bg-surface p-5 md:p-6'
  return (
    <article
      data-layout={variant}
      className={`flex min-w-0 flex-col ${layout} ${variant === 'wide' ? 'md:pr-[48%] md:gap-1' : ''}`}
    >
      <div
        className={
          grid
            ? '-mx-4 flex items-center justify-between gap-3 bg-accent/[.065] px-4 py-2 text-sm'
            : 'flex items-center justify-between gap-3 text-sm'
        }
      >
        {grid ? (
          <>
            <div className="min-w-0">
              <span className="block text-xs text-text-muted [overflow-wrap:anywhere]">
                {owner}
              </span>
              {title}
            </div>
            <GitBranches />
          </>
        ) : row ? (
          title
        ) : (
          <span className="text-text-muted [overflow-wrap:anywhere]">
            {owner}
          </span>
        )}
        <span
          className={`shrink-0 font-semibold tabular-nums ${illustrated ? 'text-xl' : 'text-base'}`}
          title={String(stars) + ' Stars'}
        >
          <span className="sr-only">仓库星标 </span>
          <span className="mr-1 text-[#e6a123]" aria-hidden="true">
            ★
          </span>
          {compact.format(stars).toLowerCase()}
        </span>
      </div>
      {illustrated && <GitBranches />}
      {!row && !grid && title}
      <p
        ref={desc}
        className={`mt-1.5 text-text-secondary [overflow-wrap:anywhere] ${grid ? 'text-[.8rem] leading-snug' : 'text-sm leading-relaxed'} ${onRead ? 'line-clamp-3' : grid && !expanded ? 'line-clamp-2' : ''}`}
      >
        {intro}
      </p>
      {grid && clipped && (
        <button
          className="cursor-pointer self-start text-xs font-semibold text-accent hover:text-[var(--home-ink)]"
          aria-expanded={expanded}
          onClick={() => {
            setExpanded(!expanded)
          }}
        >
          {expanded ? '收起' : '展开简介'}
        </button>
      )}
      {onRead && clipped && (
        <button
          className="mt-1 cursor-pointer self-start text-sm font-semibold text-accent hover:text-[var(--home-ink)]"
          aria-haspopup="dialog"
          onClick={() => {
            onRead(project)
          }}
        >
          查看完整简介
        </button>
      )}
      {!row && <div className={grid ? 'mt-auto pt-2' : 'mt-auto pt-4'} />}
      <div
        className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-[var(--color-border)] text-[.78rem] font-medium ${row ? 'pt-2' : grid ? 'border-t pt-0.5' : 'border-t pt-3'}`}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {language && (
            <p className="flex items-center gap-1.5 text-text-muted [overflow-wrap:anywhere]">
              <span
                className="size-2 rounded-full"
                style={{
                  backgroundColor: languages[language] ?? 'var(--color-accent)',
                }}
              />
              {language}
            </p>
          )}
          <span className={states[status][1]}>{states[status][0]}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4">
          <a
            href={href + '/pull/' + pr}
            target="_blank"
            rel="noreferrer"
            aria-label={`查看 ${repo} 的 PR`}
            className="inline-flex items-center gap-1.5 whitespace-nowrap py-1.5 text-text-secondary hover:text-accent"
          >
            <svg
              aria-hidden="true"
              width="1.1em"
              height="1.1em"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="3" cy="3" r="1.75" />
              <circle cx="3" cy="13" r="1.75" />
              <circle cx="13" cy="13" r="1.75" />
              <path d="M3 5v6M13 11V6a3 3 0 0 0-3-3H8m2-2L8 3l2 2" />
            </svg>
            查看 PR
          </a>
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={`查看 ${repo} 仓库`}
            className="inline-flex items-center gap-1.5 whitespace-nowrap py-1.5 text-sm font-bold text-accent hover:text-[var(--home-ink)]"
          >
            <SiteIcon name="GitHub" />
            查看仓库
          </a>
        </div>
      </div>
    </article>
  )
}
