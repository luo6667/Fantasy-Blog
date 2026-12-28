import clsx from 'clsx'
import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'

import PaperTitleArt from '@/components/common/PaperTitleArt'
import SafeImg from '@/components/common/SafeImg'
import SiteIcon, { type SiteIconName } from '@/components/common/SiteIcon'
import VisibleMotionImage from '@/components/common/VisibleMotionImage'
import { ABOUT_CORE_SKILLS, ABOUT_PROFILE, ABOUT_TOOL_GROUPS } from '@/constants'
import type { OpenProject } from '@/lib/api'
import { SITE_URL } from '@/lib/seo'
import type { EducationItem, InternshipItem, ResumeProjectItem } from '@/types/api'

import styles from './About.module.css'
import { getProjectPresentation, type PublishedProject } from './projectPresentation'
import { skillIconColors, skillIcons } from './skillIcons'
import { toolGroupPaths, toolLogos } from './toolIcons'

type AboutProps = {
  education: EducationItem[]
  internships: InternshipItem[]
  projects: ResumeProjectItem[]
  homeProjects: PublishedProject[]
  contributions: { items: Pick<OpenProject, 'repo' | 'pr' | 'intro' | 'language'>[]; more: boolean }
}

function Heading({ id, icon, children }: { id: string; icon: SiteIconName; children: ReactNode }) {
  return (
    <h2 className={styles.heading} id={id} lang="en">
      <SiteIcon name={icon} />
      {children}
    </h2>
  )
}

function Tags({ values, withIcons = false }: { values: string[]; withIcons?: boolean }) {
  return (
    <ul className={clsx(styles.tags, withIcons && styles.skillBadges)} role="list">
      {values.map((value) => {
        const icon = withIcons ? skillIcons[value] : undefined
        const logo = withIcons ? toolLogos[value] : undefined
        return (
          <li key={value}>
            {logo && (
              <Image
                src={`/images/about/tools/${logo.file}`}
                alt=""
                width={20}
                height={20}
                className={logo.mono ? styles.monoLogo : undefined}
                unoptimized
              />
            )}
            {icon && (
              <svg
                viewBox="0 0 24 24"
                fill={skillIconColors[value] ?? 'currentColor'}
                aria-hidden="true"
              >
                <path d={icon} />
              </svg>
            )}
            {value}
          </li>
        )
      })}
    </ul>
  )
}

function DetailList({ items }: { items: string[] }) {
  return (
    <ul className={styles.detailList} role="list">
      {items.map((item, index) => (
        <li key={`${String(index)}-${item}`}>{item}</li>
      ))}
    </ul>
  )
}

function ProjectCard({
  project,
  homeProjects,
}: {
  project: ResumeProjectItem
  homeProjects: PublishedProject[]
}) {
  const { published, isPortfolio, cover, summary } = getProjectPresentation(project, homeProjects)
  const link = published?.link || (isPortfolio ? SITE_URL.origin : undefined)
  const [first, ...remaining] = project.meta
    .split('·')
    .map((item) => item.trim())
    .filter(Boolean)
  const period = first && /^\d{4}(?:[./-]\d{1,2})?\s*[–—-]/.test(first) ? first : undefined
  const tags = first && !period ? [first, ...remaining] : remaining

  return (
    <article className={styles.card}>
      <div className={styles.projectTop} data-cover={cover ? true : undefined}>
        {cover && (
          <SafeImg
            src={cover}
            alt={(project.cover === undefined && published?.coverAlt) || `${project.title}截图`}
            className={styles.projectCover}
            sizes="(max-width: 600px) 92vw, 240px"
            thumbnail
            fallbackText="项目截图"
          />
        )}
        <div className={styles.projectCopy}>
          <div className={styles.projectHeading}>
            <h3>
              {published && published.name !== project.title ? published.name : project.title}
            </h3>
            {link && (
              <a className={styles.textLink} href={link} target="_blank" rel="noreferrer">
                {isPortfolio ? '访问站点' : '查看项目'} <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
          {published && published.name !== project.title && (
            <p className={styles.projectSubtitle}>{project.title}</p>
          )}
          {period && <p className={clsx(styles.muted, styles.projectPeriod)}>{period}</p>}
          {summary && <p>{summary}</p>}
          {tags.length > 0 && <Tags values={tags} />}
        </div>
      </div>
      {project.desc.length > 0 && (
        <div className={styles.projectDetails}>
          <h4>实现亮点</h4>
          <DetailList items={project.desc} />
        </div>
      )}
    </article>
  )
}

export default function About({
  education,
  internships,
  projects,
  homeProjects,
  contributions,
}: AboutProps) {
  return (
    <main className={clsx('paper-handwriting', styles.page)}>
      <header className={clsx('paper-hero', styles.hero)}>
        <div className={clsx(styles.container, styles.heroInner)}>
          <div>
            <h1 className={clsx('paper-hero-title paper-art-heading', styles.title)}>
              <span className="paper-title-label">你好，我是 {ABOUT_PROFILE.name}</span>
              <PaperTitleArt name="about" />
            </h1>
            <p className={styles.lead}>全栈开发实践者，AI Agent 探索者</p>
          </div>
          <VisibleMotionImage
            className={styles.mascot}
            poster="/images/desk-cat/about-hello-poster.webp"
            animation="/images/desk-cat/about-hello-loop.webp"
            alt=""
            width={232}
            height={200}
            loading="eager"
            fetchPriority="low"
          />
        </div>
      </header>

      <div className={clsx(styles.container, styles.content)}>
        <div className={styles.introGrid}>
          <section aria-labelledby="about-profile" className={clsx(styles.card, styles.profile)}>
            <h2 id="about-profile" className={styles.profileHeading} lang="en">
              Who I Am
            </h2>
            <p>{ABOUT_PROFILE.intro}</p>
            <VisibleMotionImage
              className={styles.profileCat}
              poster="/images/desk-cat/reading-loop-clear-poster.webp"
              animation="/images/desk-cat/reading-loop-clear.webp"
              alt=""
              width={200}
              height={200}
              fetchPriority="low"
            />
          </section>
          <div className={styles.introDetails}>
            <section
              aria-labelledby="about-education"
              className={clsx(styles.section, styles.card)}
            >
              <Heading id="about-education" icon="book">
                Education
              </Heading>
              {education.length > 0 ? (
                <ul className={styles.education} role="list">
                  {education.map(({ title, school, year, desc }) => (
                    <li key={`${school}-${title}-${year}`}>
                      <div className={styles.educationTitle}>
                        <h3>
                          {school} · {title}
                        </h3>
                        {year && <p className={styles.educationYear}>{year}</p>}
                      </div>
                      {desc && <p>{desc}</p>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.muted}>暂无教育经历。</p>
              )}
            </section>

            <section aria-labelledby="about-focus" className={clsx(styles.section, styles.focus)}>
              <Heading id="about-focus" icon="wenjian">
                Current Focus
              </Heading>
              <div className={styles.columns}>
                {ABOUT_PROFILE.focus.map(({ title, content }) => (
                  <article key={title} className={styles.card}>
                    <h3>{title}</h3>
                    <p>{content}</p>
                  </article>
                ))}
              </div>
            </section>
          </div>
        </div>

        <section aria-labelledby="about-skills" className={styles.section}>
          <Heading id="about-skills" icon="fenxiang">
            Skills
          </Heading>
          <div className={styles.card}>
            <dl className={styles.matrix}>
              {ABOUT_CORE_SKILLS.map(({ label, tags }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    <Tags values={tags} withIcons />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section aria-labelledby="about-tools" className={styles.section}>
          <Heading id="about-tools" icon="banshou">
            Tools
          </Heading>
          <dl className={clsx(styles.card, styles.tools)}>
            {ABOUT_TOOL_GROUPS.map(({ label, icon, tags }) => (
              <div key={label}>
                <dt>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d={toolGroupPaths[icon]} />
                  </svg>
                  {label}
                </dt>
                <dd>
                  <Tags values={tags} withIcons />
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="about-motto" className={styles.section}>
          <Heading id="about-motto" icon="xiaoxi">
            Personal Motto
          </Heading>
          <blockquote className={clsx(styles.card, styles.quote)}>
            {/* <span aria-hidden="true">“</span> */}
            <p>“There is nothing noble in being superior to your fellow man; true nobility is being superior to your former self”</p>
          </blockquote>
        </section>

        {internships.length > 0 && (
          <section aria-labelledby="about-internships" className={styles.section}>
            <Heading id="about-internships" icon="wenjian">
              Internships
            </Heading>
            <div className={styles.stack}>
              {internships.map(({ company, role, period, desc }) => (
                <article key={`${company}-${role}-${period}`} className={styles.card}>
                  <h3>{role}</h3>
                  <p className={styles.muted}>
                    {company} · {period}
                  </p>
                  <DetailList items={desc} />
                </article>
              ))}
            </div>
          </section>
        )}

        <section id="projects" aria-labelledby="about-projects" className={styles.section}>
          <Heading id="about-projects" icon="wenjian">
            Projects
          </Heading>
          {projects.length > 0 ? (
            <div className={styles.stack}>
              {projects.map((project) => (
                <ProjectCard key={project.title} project={project} homeProjects={homeProjects} />
              ))}
            </div>
          ) : (
            <p className={clsx(styles.card, styles.muted)}>暂无项目经历。</p>
          )}
        </section>

        {contributions.items.length > 0 && (
          <section aria-labelledby="about-contributions" className={styles.section}>
            <div className={styles.sectionBar}>
              <Heading id="about-contributions" icon="GitHub">
                Open Source Contributions
              </Heading>
              {contributions.more && (
                <Link className={styles.textLink} href="/home#open-source">
                  全部贡献 <span aria-hidden="true">→</span>
                </Link>
              )}
            </div>
            <div className={styles.columns}>
              {contributions.items.map(({ repo, intro, pr, language }) => (
                <article key={`${repo}-${pr}`} className={clsx(styles.card, styles.contribution)}>
                  <div className={styles.projectHeading}>
                    <h3>
                      <a href={`https://github.com/${repo}`} target="_blank" rel="noreferrer">
                        {repo}
                      </a>
                    </h3>
                    {language && <span className={styles.badge}>{language}</span>}
                  </div>
                  <p>{intro}</p>
                  <a
                    className={styles.textLink}
                    href={`https://github.com/${repo}/pull/${encodeURIComponent(pr)}`}
                    aria-label={`查看 ${repo} 的 PR #${pr}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    查看 PR <span aria-hidden="true">↗</span>
                  </a>
                </article>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="about-contact" className={styles.section}>
          <Heading id="about-contact" icon="youjian">
            Contact
          </Heading>
          <div className={styles.contact}>
            <a href="mailto:ljw15875758942@163.com">
              <SiteIcon name="youjian" /> ljw15875758942@163.com
            </a>
            <a href="https://github.com/luo6667" target="_blank" rel="noreferrer">
              <SiteIcon name="GitHub" /> GitHub{' '}
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </section>
      </div>
    </main>
  )
}
