import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { ApiError, articleApi } from '@/lib/api';
import { absoluteSiteUrl, blogMetadata, SITE_AUTHOR } from '@/lib/seo';
import BlogDetailView from '@/views/blog-detail';

interface BlogDetailPageProps {
  params: Promise<{ id: string }>;
}

export const revalidate = 3600;

// Render article URLs on first request, including articles published after the build.
export function generateStaticParams() {
  return [];
}

const getArticle = cache(async (id: string) => {
  try {
    const { cover: _cover, ...article } = await articleApi.detail(id);
    return article;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({ params }: BlogDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const article = await getArticle(id);

  return blogMetadata(
    `/blog/${encodeURIComponent(article.id)}`,
    `${article.title} · Fantasy`,
    article.excerpt,
    { publishedTime: article.createdAt, modifiedTime: article.updatedAt },
  );
}

export default async function BlogDetailPage({ params }: BlogDetailPageProps) {
  const { id } = await params;
  const article = await getArticle(id);
  const url = absoluteSiteUrl(`/blog/${encodeURIComponent(article.id)}`);
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    mainEntityOfPage: url,
    headline: article.title,
    description: article.excerpt,
    datePublished: article.createdAt,
    dateModified: article.updatedAt,
    author: { '@type': 'Person', name: SITE_AUTHOR, url: absoluteSiteUrl('/about') },
    inLanguage: 'zh-CN',
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
      />
      <BlogDetailView initialArticle={article} />
    </>
  );
}
