import Link from 'next/link'

import SiteIcon from '@/components/common/SiteIcon'
import type { PlanContent } from '@/types/api'

import { calculateProgress, findCurrentStage } from '../plan/planData'
import styles from './Home.module.css'

export default function InProgress({ content }: { content: PlanContent }) {
  const stage = findCurrentStage(content)
  const progress = calculateProgress(stage?.goals ?? [])
  const summary = stage?.summary || content.summary

  return (
    <section className="flex min-w-0 flex-col" aria-labelledby="home-plan-title">
      <h2 id="home-plan-title" className={`paper-handwriting mb-4 ${styles.sectionTitle ?? ''}`}>
        <SiteIcon name="banshou" />
        正在构建
      </h2>
      <div className={`${styles.card ?? ''} flex flex-1 flex-col gap-1.5 p-1.5`}>
        <div className="flex flex-1 flex-col gap-4 rounded-lg bg-[var(--home-terminal)] p-4 text-[var(--home-terminal-ink)] lg:p-5">
          <div className="flex gap-1.5" aria-hidden="true">
            <span className="size-2 rounded-full bg-[#ef9b7b]" />
            <span className="size-2 rounded-full bg-[#f2cf77]" />
            <span className="size-2 rounded-full bg-[var(--home-terminal-accent)]" />
          </div>
          <div className="flex flex-1 flex-col justify-center gap-3 md:py-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="paper-handwriting min-w-0 text-xl leading-snug [overflow-wrap:anywhere]">
                <span className="mr-1.5 text-[var(--home-terminal-accent)]" aria-hidden="true">
                  &gt;
                </span>
                {stage?.title || content.title || '当前阶段'}
              </h3>
              {progress.total > 0 && (
                <span
                  className="shrink-0 text-sm font-semibold text-[var(--home-terminal-accent)]"
                  aria-label={`已完成 ${String(progress.done)} 个，共 ${String(progress.total)} 个子目标`}
                >
                  {progress.done}/{progress.total}
                </span>
              )}
            </div>
            {summary && (
              <p className="text-sm leading-relaxed text-[var(--home-terminal-ink)]/85">
                {summary}
              </p>
            )}
          </div>
          {progress.total > 0 && (
            <progress
              className={styles.progress}
              aria-label="当前阶段进度"
              max={progress.total}
              value={progress.done}
            />
          )}
        </div>
        <Link
          href="/plan"
          className="block rounded-md bg-[var(--home-highlight)] px-3 py-2 text-center text-sm font-semibold text-[var(--home-green)] transition-colors hover:text-[var(--home-ink)] focus-visible:outline-2 focus-visible:outline-[var(--home-green)]"
        >
          查看目标规划 →
        </Link>
      </div>
    </section>
  )
}
