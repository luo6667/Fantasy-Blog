import { createHash } from 'node:crypto';

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { cache } from 'react';

import QueryProvider from '@/components/providers/QueryProvider';
import StructuredData from '@/components/StructuredData';
import { ApiError } from '@/lib/api';
import { getPublicArticle } from '@/lib/publicContentCache';
import { absoluteSiteUrl, blogMetadata, person, website } from '@/lib/seo';
import BlogDetailView from '@/views/blog-detail';

interface BlogDetailPageProps {
  params: Promise<{ id: string }>;
}

const getArticle = cache(async (id: string) => {
  try {
    await connection();
    const { cover, ...article } = await getPublicArticle(id);
    const version = createHash('sha256')
      .update(JSON.stringify([article.title, article.primaryTag.name, cover, article.updatedAt]))
      .digest('hex').slice(0, 16);
    const image = absoluteSiteUrl('/blog/' + encodeURIComponent(article.id) + '/share?v=' + version);
    return { article, image };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({ params }: BlogDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const { article, image } = await getArticle(id);

  return blogMetadata(
    `/blog/${encodeURIComponent(article.id)}`,
    `${article.title} · Fantasy`,
    article.excerpt,
    { publishedTime: article.createdAt, modifiedTime: article.updatedAt },
    image,
  );
}

export default async function BlogDetailPage({ params }: BlogDetailPageProps) {
  const { id } = await params;
  const { article, image } = await getArticle(id);
  const url = absoluteSiteUrl(`/blog/${encodeURIComponent(article.id)}`);
  const structuredData = {
    url,
    image,
    isPartOf: website,
    articleSection: article.primaryTag.name,
    keywords: article.subTags,
    '@type': 'BlogPosting',
    mainEntityOfPage: url,
    headline: article.title,
    description: article.excerpt,
    datePublished: article.createdAt,
    dateModified: article.updatedAt,
    author: person,
    inLanguage: 'zh-CN',
  };

  return (
    <>
      <StructuredData data={structuredData} />
      <QueryProvider>
        <BlogDetailView article={article} />
      </QueryProvider>
    </>
  );
}
