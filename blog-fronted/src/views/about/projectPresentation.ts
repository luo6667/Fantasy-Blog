import type { HomeProjectItem, ResumeProjectItem } from '@/types/api'

export type PublishedProject = Pick<
  HomeProjectItem,
  'name' | 'summary' | 'desc' | 'cover' | 'coverAlt' | 'link'
>

export function getProjectPresentation(project: ResumeProjectItem, homeProjects: PublishedProject[]) {
  const published = homeProjects.find(
    ({ name, desc }) => name === project.title || desc?.split(' —— ', 1)[0] === project.title,
  )
  const isPortfolio = project.title === '个人主页'

  return {
    published,
    isPortfolio,
    cover: project.cover ?? (published?.cover || (isPortfolio ? '/images/about/portfolio.webp' : '')),
    summary: project.summary ?? published?.summary ?? '',
  }
}
