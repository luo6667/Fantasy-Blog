import Link from 'next/link'

import { SafeImg } from '@/components/common'
import SiteIcon from '@/components/common/SiteIcon'
import type { HomeArticle } from '@/lib/homeFeaturedArticles'

import styles from './Home.module.css'

export default function FeaturedPosts({ posts }: { posts: HomeArticle[] }) {
  return (
    <section className="flex min-w-0 flex-col" aria-labelledby="home-posts-title">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="home-posts-title" className={`paper-handwriting ${styles.sectionTitle ?? ''}`}>
          <SiteIcon name="book" />
          精选文章
        </h2>
        <Link href="/blog" className="text-sm font-medium text-[var(--home-ink)] hover:text-accent">
          全部文章 →
        </Link>
      </div>
      {posts.length ? (
        <ul className={`${styles.card ?? ''} flex flex-1 flex-col divide-y divide-[var(--home-border)] px-3 sm:px-4`}>
          {posts.map((post) => (
            <li key={post.id} className="flex flex-1">
              <Link
                href={`/blog/${post.id}`}
                prefetch={false}
                className="group flex min-h-20 w-full min-w-0 items-center gap-2 py-3 focus-visible:outline-2 focus-visible:outline-[var(--home-ink)] sm:min-h-24 sm:gap-3 sm:py-3.5 lg:min-h-28 lg:gap-4"
              >
                <time
                  dateTime={post.date}
                  className="shrink-0 border-r border-[var(--home-border)] pr-2 leading-tight tabular-nums sm:pr-3"
                >
                  <span className="block text-xs text-text-muted">{post.date.slice(0, 4)}</span>
                  <span className="block text-sm font-extrabold text-[var(--home-ink)]">
                    {post.date.slice(5)}
                  </span>
                </time>
                <span className="min-w-0 flex-1">
                  <span className="paper-handwriting block text-lg leading-snug transition-colors [overflow-wrap:anywhere] group-hover:text-[var(--home-ink)]">
                    {post.title}
                  </span>
                  <span className="mt-1 inline-block rounded-full bg-[var(--home-tag)] px-2 py-0.5 text-xs leading-tight text-[var(--home-ink)]">
                    {post.primaryTag.name}
                  </span>
                </span>
                {post.cover && (
                  <SafeImg
                    src={post.cover}
                    alt=""
                    fallbackText=""
                    thumbnail
                    sizes="(min-width: 1024px) 160px, (min-width: 640px) 124px, 80px"
                    className="aspect-video w-[4.5rem] shrink-0 rounded-md bg-[var(--home-paper)] sm:w-28 lg:w-36 [&_img]:object-contain"
                  />
                )}
                <span aria-hidden="true" className="shrink-0 text-[var(--home-ink)]">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`${styles.card ?? ''} p-5 text-sm text-text-muted`}>暂时没有文章。</p>
      )}
    </section>
  )
}
