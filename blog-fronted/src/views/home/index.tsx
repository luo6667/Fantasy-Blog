import type { ReactNode } from 'react'

import type { HomeProjectItem } from '@/types/api'

import Hero from './Hero'
import styles from './Home.module.css'

export default function HomeView({
  openSource,
  contributions,
  posts,
  work,
  plan,
}: {
  openSource: ReactNode
  contributions: ReactNode
  posts: ReactNode
  work: ReactNode
  plan: ReactNode
}) {
  return (
    <main className={`paper-handwriting ${styles.page ?? ''}`}>
      <Hero />
      <div className={`${styles.container ?? ''} grid gap-10 py-8 md:gap-12 md:py-10`}>
        {work}
        {openSource}
        <div className="grid min-w-0 gap-8 md:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] md:gap-5">
          {posts}
          {plan}
        </div>
        {contributions}
      </div>
    </main>
  )
}

export function featuredProjects(value: unknown) {
  const projects = Array.isArray(value) ? (value as StoredProject[]) : []
  return projects
    .map(normalizeProject)
    .filter((project) => project.featured)
    .sort((a, b) => a.order - b.order)
    .slice(0, 3)
}

/** 兼容旧数据：只有 name/desc/tags 时回退到 desc，并补齐 featured/order */
type StoredProject = Partial<HomeProjectItem> & { name: string; desc?: string }

function normalizeProject(project: StoredProject, index: number): HomeProjectItem {
  return {
    name: project.name,
    summary: project.summary ?? project.desc ?? '',
    category: project.category ?? '',
    year: project.year ?? '',
    cover: project.cover ?? '',
    coverAlt: project.coverAlt ?? '',
    tags: project.tags ?? [],
    link: project.link,
    linkLabel: project.linkLabel,
    featured: project.featured ?? true,
    order: project.order ?? index + 1,
  }
}
