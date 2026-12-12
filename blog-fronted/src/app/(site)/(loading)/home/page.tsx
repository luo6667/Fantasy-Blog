import { Suspense } from 'react';

import { articleApi, contributionApi, openSourceApi, siteContentApi } from '@/lib/api';
import {
  HOME_FEATURED_ARTICLES,
  type HomeArticle,
  MAX_HOME_ARTICLES,
  readFeaturedArticleIds,
} from '@/lib/homeFeaturedArticles';
import { blogMetadata } from '@/lib/seo';
import { SITE_CONTENT_FALLBACKS } from '@/lib/siteContentFallbacks';
import type { ArticleListItem } from '@/types/api';
import HomeView from '@/views/home';
import OpenSource from '@/views/home/OpenSource';
import Practice from '@/views/home/Practice';

/**
 * 📘 app/(site)/home/page.tsx —— 首页（Server Component + 服务端取数 + ISR）
 *
 * - GitHub 贡献与首页精选文章在服务端取好，首屏直出、不发额外请求；
 * - homeProjects / plan 直接在服务端取好传给视图，不再注水缓存；
 * - 失败降级：贡献为 null（视图隐藏热力图）、文章为空数组、站点内容用默认常量，
 *   避免服务端与客户端首屏不一致；
 * - 首页内容来自运行中的 Go 后端，避免本地/CI 构建时接口不可用而缓存空数据。
 */
export const metadata = blogMetadata('/home', '首页 · Fantasy', '认识 Fantasy，浏览开发项目、精选技术文章和正在进行的学习计划。');

export const dynamic = 'force-dynamic';

async function getHomeArticles(): Promise<ArticleListItem[]> {
  const ids = await siteContentApi
    .get(HOME_FEATURED_ARTICLES)
    .then(({ value }) => readFeaturedArticleIds(value))
    .catch(() => []);
  const selected = await Promise.all(ids.map((id) => articleApi.detail(id).catch(() => null)));
  const posts = selected.filter((post) => post !== null);
  if (posts.length === MAX_HOME_ARTICLES) return posts;

  const latest = await articleApi
    .list({ page: 1, pageSize: MAX_HOME_ARTICLES })
    .then((res) => res.list)
    .catch(() => []);
  const selectedIds = new Set(posts.map((post) => post.id));
  return [...posts, ...latest.filter((post) => !selectedIds.has(post.id))].slice(0, MAX_HOME_ARTICLES);
}

export default async function HomePage() {
  // 两个次要区块并行取数、独立流式输出，不阻塞首屏。
  const openSource = openSourceApi.home().catch(() => null);
  const contributions = contributionApi.get().catch(() => null);
  const [posts, projectsValue, planValue] = await Promise.all([
    getHomeArticles(),
    siteContentApi
      .get('homeProjects')
      .then((item) => item.value)
      .catch(() => SITE_CONTENT_FALLBACKS.homeProjects),
    siteContentApi
      .get('plan')
      .then((item) => item.value)
      .catch(() => SITE_CONTENT_FALLBACKS.plan),
  ]);

  return (
    <HomeView
      posts={posts.map(({ id, title, date, primaryTag }): HomeArticle => ({ id, title, date, primaryTag }))}
      projectsValue={projectsValue}
      planValue={planValue}
    >
      <Suspense fallback={null}>
        {openSource.then((data) => data && <OpenSource data={data} />)}
      </Suspense>
      <Suspense fallback={null}>
        {contributions.then((data) => <Practice contributions={data} />)}
      </Suspense>
    </HomeView>
  );
}
