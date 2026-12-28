import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import QueryProvider from '@/components/providers/QueryProvider';
import StructuredData from '@/components/StructuredData';
import { BLOG_PAGE_SIZE, blogPath } from '@/lib/blogPages';
import { getBlogArticles, getBlogTags } from '@/lib/publicContentCache';
import { absoluteSiteUrl, blogMetadata, website } from '@/lib/seo';
import BlogView from '@/views/blog';

export function listingMetadata(page: number) {
  const suffix = page === 1 ? '' : '第 ' + String(page) + ' 页';
  return blogMetadata(
    blogPath(page),
    '博客' + suffix + ' · Fantasy',
    'Fantasy 的技术博客' + suffix + '，分享前端工程、开发工具和 AI 全栈实践。',
  );
}

export default async function Listing({ page }: { page: number }) {
  await connection();
  const [articles, tags] = await Promise.all([
    getBlogArticles(page),
    getBlogTags().catch(() => null),
  ]);
  if (page > 1 && !articles.list.length) notFound();

  const data = {
    '@type': 'CollectionPage',
    name: listingMetadata(page).title,
    url: absoluteSiteUrl(blogPath(page)),
    isPartOf: website,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: articles.list.map((article, index) => ({
        '@type': 'ListItem',
        position: (page - 1) * BLOG_PAGE_SIZE + index + 1,
        name: article.title,
        url: absoluteSiteUrl('/blog/' + encodeURIComponent(article.id)),
      })),
    },
  };
  return (
    <>
      <StructuredData data={data} />
      <QueryProvider>
        <BlogView initialArticles={articles} initialTags={tags} />
      </QueryProvider>
    </>
  );
}
