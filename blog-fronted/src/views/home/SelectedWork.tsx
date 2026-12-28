import SiteIcon from '@/components/common/SiteIcon'
import type { HomeProjectItem } from '@/types/api'

import styles from './Home.module.css'
import ProjectCover from './ProjectCover'

export default function SelectedWork({ projects }: { projects: HomeProjectItem[] }) {
  const [lead, ...secondary] = projects
  const hasPair = secondary.length > 1

  return (
    <section id="work" className={`${styles.blueAccent ?? ''} min-w-0 scroll-mt-20`} aria-labelledby="home-work-title">
      <h2 id="home-work-title" className={`mb-4 paper-handwriting ${styles.sectionTitle ?? ''}`}>
        <SiteIcon name="book" />
        精选作品
      </h2>
      {lead ? (
        <div className="grid gap-4">
          <WorkCard project={lead} index={0} prominent />
          {secondary.length > 0 && (
            <div className={`grid gap-4 ${hasPair ? 'md:grid-cols-2' : ''}`}>
              {secondary.map((project, index) => (
                <WorkCard
                  key={`${String(project.order)}-${project.name}`}
                  project={project}
                  index={index + 1}
                  wide={!hasPair}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className={`${styles.card ?? ''} p-5 text-sm text-text-muted`}>暂时没有精选作品。</p>
      )}
    </section>
  )
}

function WorkCard({
  project,
  index,
  prominent = false,
  wide = false,
}: {
  project: HomeProjectItem
  index: number
  prominent?: boolean
  wide?: boolean
}) {
  const layout = prominent
    ? 'md:min-h-[clamp(21.5rem,41vw,23rem)] md:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]'
    : wide
      ? 'md:grid-cols-[minmax(0,1fr)_minmax(0,1.75fr)]'
      : 'grid-rows-[auto_1fr]'
  const projectLink = project.link && (
    <a
      href={project.link}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-accent hover:text-[var(--home-ink)]"
    >
      <SiteIcon name="GitHub" className="shrink-0" />
      <span className="[overflow-wrap:anywhere]">{project.linkLabel || '查看项目'}</span>
    </a>
  )

  return (
    <article className={`${styles.card ?? ''} grid min-w-0 gap-1 p-1.5 ${layout}`}>
      <ProjectCover
        project={project}
        index={index}
        className={`rounded-lg ${prominent ? 'aspect-video md:aspect-auto' : 'aspect-[8/5]'}`}
      />
      <div
        className={`flex min-w-0 flex-col items-start gap-2.5 p-3.5 ${prominent ? 'md:gap-4 md:px-5 md:py-5' : 'md:px-4'} ${prominent || wide ? 'md:justify-center' : ''}`}
      >
        <div className="flex w-full items-baseline justify-between gap-3">
          <h3
            className={`paper-handwriting min-w-0 leading-tight [overflow-wrap:anywhere] ${prominent ? 'text-[clamp(1.65rem,3.6vw,2.35rem)]' : 'text-[clamp(1.15rem,2.2vw,1.3rem)]'}`}
          >
            {project.name}
          </h3>
          {!prominent && projectLink && <div className="ml-auto max-w-1/2 shrink-0">{projectLink}</div>}
        </div>
        {prominent && project.summary && (
          <p className="text-base leading-relaxed text-text-secondary [overflow-wrap:anywhere]">
            {project.summary}
          </p>
        )}
        {(project.tags.length > 0 || (prominent && projectLink)) && (
          <div
            className={`flex w-full flex-wrap items-center gap-x-3 gap-y-2.5 ${prominent ? 'md:flex-col md:items-start' : ''}`}
          >
            {project.tags.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label="项目标签">
                {project.tags.map((tag) => (
                  <li
                    key={tag}
                    className="max-w-full rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent [overflow-wrap:anywhere]"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            )}
            {prominent && projectLink}
          </div>
        )}
      </div>
    </article>
  )
}
