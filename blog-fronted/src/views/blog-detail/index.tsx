import Link from 'next/link'

import MdxContent from '@/components/common/MdxContent'
import Tag from '@/components/common/Tag'
import type { ArticleDetail } from '@/types/api'

import ArticleAdminActions from './ArticleAdminActions'
import ArticleTOC from './ArticleTOC'
import LazyArticleInteraction from './LazyArticleInteraction'

export default function BlogDetail({ article }: { article: ArticleDetail }) {
  return (
    <main>
      <section className="relative z-[1] px-6 py-16">
        <div className="mx-auto max-w-page">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <Link href="/blog" className="inline-block text-sm text-text-muted transition-colors hover:text-accent">
              ← 返回博客列表
            </Link>
            <ArticleAdminActions id={article.id} />
          </div>
          <article>
            <div className="flex flex-wrap gap-x-2 text-xs text-text-muted">
              <Link href="/about" rel="author">Fantasy</Link>
              <time dateTime={article.createdAt}>发布于 {article.date}</time>
              {article.updatedAt !== article.createdAt && (
                <time dateTime={article.updatedAt}>更新于 {article.updatedAt.slice(0, 10)}</time>
              )}
            </div>
            <h1 className="paper-handwriting mb-4 text-[clamp(1.85rem,4vw,2.9rem)] leading-[1.15]">
              {article.title}
            </h1>
            {article.excerpt && (
              <p className="mb-6 max-w-prose text-base leading-[1.8] text-text-muted">{article.excerpt}</p>
            )}
            <div className="mb-8 flex flex-wrap items-center gap-1.5">
              <Tag variant="accent">{article.primaryTag.name}</Tag>
              {article.subTags.map(t => <Tag key={t} variant="outline">{t}</Tag>)}
            </div>
            <ArticleTOC headings={article.toc ?? []} variant="mobile" />
            <div className="relative">
              <MdxContent html={article.contentHtml} />
              <LazyArticleInteraction key={article.id} articleID={article.id} />
              <div className="hidden min-[1400px]:block">
                <ArticleTOC headings={article.toc ?? []} variant="desktop" />
              </div>
            </div>
          </article>
        </div>
      </section>
    </main>
  )
}
