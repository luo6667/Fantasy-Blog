import { connection } from 'next/server'
import { Suspense } from 'react'

import { PLAN_CONTENT } from '@/constants/plan'
import { openSourceApi } from '@/lib/api'
import { getHomeArticles, getHomePlan, getHomeProjects } from '@/lib/publicContentCache'
import { blogMetadata } from '@/lib/seo'
import HomeView, { featuredProjects } from '@/views/home'
import FeaturedPosts from '@/views/home/FeaturedPosts'
import InProgress from '@/views/home/InProgress'
import LazyPractice from '@/views/home/LazyPractice'
import OpenSource from '@/views/home/OpenSource'
import SelectedWork from '@/views/home/SelectedWork'
import { normalizePlanContent } from '@/views/plan/planData'

export const metadata = blogMetadata(
  '/home',
  '首页 · Fantasy',
  '认识 Fantasy，浏览开发项目、精选技术文章和正在进行的学习计划。',
)

async function Work() {
  const content = await getHomeProjects().catch(() => null)
  return <SelectedWork projects={featuredProjects(content?.value)} />
}

async function Posts() {
  return <FeaturedPosts posts={await getHomeArticles().catch(() => [])} />
}

async function Plan() {
  const content = await getHomePlan().catch(() => null)
  return <InProgress content={normalizePlanContent(content?.value, PLAN_CONTENT)} />
}

async function OpenSourceSection() {
  const data = await openSourceApi.home().catch(() => null)
  return data && <OpenSource data={data} />
}

export default async function HomePage() {
  // Generate the shell at request time, without a Go server dependency at build time.
  await connection()

  return (
    <HomeView
      work={<Suspense fallback={<div id="work" className="min-h-64 scroll-mt-20 md:min-h-96" aria-hidden="true" />}><Work /></Suspense>}
      posts={<Suspense fallback={<div className="min-h-48" aria-hidden="true" />}><Posts /></Suspense>}
      plan={<Suspense fallback={<div className="min-h-48" aria-hidden="true" />}><Plan /></Suspense>}
      openSource={<Suspense fallback={null}><OpenSourceSection /></Suspense>}
      contributions={<LazyPractice />}
    />
  )
}
