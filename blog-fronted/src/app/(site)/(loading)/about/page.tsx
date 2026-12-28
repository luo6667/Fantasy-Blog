import StructuredData from '@/components/StructuredData'
import { openSourceApi, siteContentApi } from '@/lib/api'
import { absoluteSiteUrl, blogMetadata, person, SITE_URL } from '@/lib/seo'
import type { ResumeProjectItem } from '@/types/api'
import About from '@/views/about'
import type { PublishedProject } from '@/views/about/projectPresentation'
import published from '@/views/about/publishedContent.json'

export const metadata = blogMetadata(
  '/about',
  '关于 · Fantasy',
  'Fantasy 的学习经历、技术栈、项目与开源贡献。',
)
export const dynamic = 'force-dynamic'

const usePublishedApi = process.env.NODE_ENV === 'development'

async function readPublished<T>(path: string) {
  const response = await fetch(new URL(`/api/${path}`, SITE_URL), {
    signal: AbortSignal.timeout(2500),
  })
  if (!response.ok) throw new Error('Published content unavailable')
  const payload = (await response.json()) as { code: number; data?: T }
  if (payload.code !== 0 || payload.data == null) throw new Error('Published content unavailable')
  return payload.data
}

async function readContent<K extends Exclude<keyof typeof published, 'contributions'>>(key: K) {
  try {
    if (usePublishedApi) {
      const { value } = await readPublished<{ value: (typeof published)[K] }>(`site-content/${key}`)
      return value
    }
    const { value } = await siteContentApi.get(key, AbortSignal.timeout(2500))
    return value as (typeof published)[K]
  } catch {
    return published[key]
  }
}

function readContributions() {
  const request = usePublishedApi
    ? readPublished<typeof published.contributions>('open-source?view=home')
    : openSourceApi.home()
  return request.catch(() => published.contributions)
}

async function readProjects(): Promise<[ResumeProjectItem[], PublishedProject[]]> {
  try {
    const signal = AbortSignal.timeout(2500)
    const [resume, home] = await Promise.all([
      siteContentApi.get('resumeProjects', signal),
      siteContentApi.get('homeProjects', signal),
    ])
    return [resume.value as ResumeProjectItem[], home.value as PublishedProject[]]
  } catch {
    if (!usePublishedApi) return [published.resumeProjects, published.homeProjects]
  }

  const [projects, homeProjects] = await Promise.all([
    readContent('resumeProjects'),
    readContent('homeProjects'),
  ])
  // The production upload server restricts cross-origin embedding in localhost.
  const previews = homeProjects.map((project) => {
    const cover = published.homeProjects.find(
      ({ name, cover }) => name === project.name && cover.startsWith('/images/about/'),
    )?.cover
    return cover ? { ...project, cover } : project
  })
  return [projects, previews]
}

export default async function AboutPage() {
  const [education, internships, [projects, homeProjects], contributions] = await Promise.all([
    readContent('education'),
    readContent('internships'),
    readProjects(),
    readContributions(),
  ])

  return (
    <>
      <StructuredData
        data={{ '@type': 'ProfilePage', url: absoluteSiteUrl('/about'), mainEntity: person }}
      />
      <About {...{ education, internships, projects, homeProjects, contributions }} />
    </>
  )
}
