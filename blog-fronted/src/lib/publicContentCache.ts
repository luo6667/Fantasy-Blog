import { revalidateTag, unstable_cache } from 'next/cache'

import { articleApi, contributionApi, openSourceApi, siteContentApi, tagApi } from '@/lib/api'
import { BLOG_PAGE_SIZE } from '@/lib/blogPages'

const homeTag = 'public-home'
const blogTag = 'public-blog'
const articlesTag = 'public-articles'
const articleTag = (id: string) => `public-article:${encodeURIComponent(id).slice(0, 200)}`
const cacheSeconds = 300

export const getHomeArticles = unstable_cache(
  () => articleApi.home(AbortSignal.timeout(2500)),
  ['public-home-articles'],
  { tags: [homeTag], revalidate: cacheSeconds },
)

export const getHomeProjects = unstable_cache(
  () => siteContentApi.get('homeProjects', AbortSignal.timeout(2500)),
  ['public-home-projects'],
  { tags: [homeTag], revalidate: cacheSeconds },
)

export const getHomePlan = unstable_cache(
  () => siteContentApi.get('plan', AbortSignal.timeout(2500)),
  ['public-home-plan'],
  { tags: [homeTag], revalidate: cacheSeconds },
)

export const getHomeOpenSource = unstable_cache(
  () => openSourceApi.home(),
  ['public-home-open-source'],
  { tags: [homeTag], revalidate: cacheSeconds },
)

export const getHomeContributions = unstable_cache(
  async () => {
    const data = await contributionApi.get(AbortSignal.timeout(8000))
    if (!data.startDate || !data.endDate || (!data.github.days.length && !data.gitee.days.length)) {
      throw new Error('Contribution calendar is unavailable')
    }
    return data
  },
  ['public-home-contributions'],
  { tags: [homeTag], revalidate: cacheSeconds },
)

export const getBlogArticles = unstable_cache(
  (page: number) => articleApi.list({ page, pageSize: BLOG_PAGE_SIZE }),
  ['public-blog-list'],
  { tags: [blogTag], revalidate: cacheSeconds },
)

export const getBlogTags = unstable_cache(
  () => tagApi.list(),
  ['public-blog-tags'],
  { tags: [blogTag], revalidate: cacheSeconds },
)

export function getPublicArticle(id: string) {
  return unstable_cache(
    (articleId: string) => articleApi.detail(articleId, AbortSignal.timeout(5000)),
    ['public-article-detail'],
    { tags: [articlesTag, articleTag(id)], revalidate: cacheSeconds },
  )(id)
}

export function revalidatePublicContent(path: string) {
  if (path === '/home') revalidateTag(homeTag, { expire: 0 })
  if (path === '/blog') revalidateTag(blogTag, { expire: 0 })
  if (path === '/blog/[id]') revalidateTag(articlesTag, { expire: 0 })

  const detail = /^\/blog\/([^/]+)$/.exec(path)?.[1]
  if (detail && path !== '/blog/[id]') {
    revalidateTag(articleTag(detail), { expire: 0 })
  }
}
