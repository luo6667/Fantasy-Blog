'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { SafeImg } from '@/components/common';
import PaperTitleArt from '@/components/common/PaperTitleArt'
import { useArticleListInfiniteQuery, useTagsQuery } from '@/hooks/queries';
import { useAuth } from '@/hooks/useAuth';
import { useVisibleMotion } from '@/hooks/useVisibleMotion';
import { blogPath } from '@/lib/blogPages';
import type { ArticleListItem, PaginatedResult, TagItem } from '@/types/api';

import styles from './Blog.module.css';

const tagIcons = new Map([
  ['前端', 'M3 4h18v16H3z M3 8h18 M10 11l-2 2 2 2m4-4 2 2-2 2'],
  ['后端', 'M4 4h16v6H4z M4 14h16v6H4z M7 7h.01M7 17h.01m4-10h5m-5 10h5'],
  ['数据库', 'M4 6a8 3 0 0 0 16 0 8 3 0 0 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0'],
  ['HTTP', 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3a13 13 0 0 1 0 18 13 13 0 0 1 0-18Z'],
  ['AIAgent', 'M6 8h12v11H6zM12 8V4m0 0h.01M3 12v3m18-3v3M9 12h.01m6 0h.01m-5 4h4'],
  ['手撕', 'm8 6-5 6 5 6m8-12 5 6-5 6m-2-14-4 16'],
]);
const tagOrder = new Map([...tagIcons.keys()].map((name, index) => [name, index]));
const allIcon = 'M4 4h6v6H4z m10 0h6v6h-6z M4 14h6v6H4z m10 0h6v6h-6z';
const searchIcon = 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.75 4.25L20 20';
const tagIcon = 'M3 4h9l9 9-8 8-10-9V4Zm4 4h.01';

function BlogIcon({ path }: { path: string }) {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function BlogCat() {
  const [image, visible] = useVisibleMotion<HTMLImageElement>(1800);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const animated = loaded && visible && !failed;

  return (
    <Image
      ref={image}
      className={styles.cat}
      data-loaded={loaded ? 'true' : undefined}
      src={animated ? '/images/desk-cat/writing-transparent.webp' : '/images/desk-cat/writing-transparent-poster.webp'}
      alt=""
      width={480}
      height={265}
      unoptimized
      fetchPriority={animated ? 'low' : 'auto'}
      onLoad={() => { setLoaded(true); }}
      onError={() => { if (animated) setFailed(true); }}
    />
  );
}

/**
 * 博客列表页
 *
 * 当前页数据由服务端渲染后经 props 注入：initialArticles 为当前页文章、
 * initialTags 为标签计数——无搜索/筛选时直接展示，不发网络请求；
 * 搜索、标签筛选、无限滚动是动态交互，仍由客户端 React Query 走
 * GET /api/articles（分页 + 标签筛选 + 标题搜索）。
 * 包含加载中 / 加载失败 / 空列表三种状态。
 *
 * 管理员登录后显示「写文章」入口。
 */
export default function Blog({
  initialArticles,
  initialTags,
}: {
  initialArticles?: PaginatedResult<ArticleListItem> | null;
  initialTags?: TagItem[] | null;
}) {
  const { isAdmin } = useAuth();
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [isComposing, setIsComposing] = useState(false);

  // 中文输入法完成组字后开始计时；回车立即搜索。
  useEffect(() => {
    if (isComposing) return;
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
    }, 500);
    return () => { window.clearTimeout(timer); };
  }, [searchInput, isComposing]);

  // 仅无搜索/无筛选时预填服务端 首屏数据；一旦搜索/切标签，query key 变化，走正常客户端 fetch
  const articleQuery = useArticleListInfiniteQuery(
    activeTag,
    search,
    !activeTag && !search ? initialArticles : null,
  );
  const { data: tags = [] } = useTagsQuery(initialTags);
  const orderedTags = [...tags].sort((a, b) =>
    (tagOrder.get(a.name) ?? tagOrder.size) - (tagOrder.get(b.name) ?? tagOrder.size),
  );

  // 无限分页：合并所有已加载页
  const articles = articleQuery.data?.pages.flatMap((p) => p.list) ?? [];
  const total = articleQuery.data?.pages[0]?.total ?? 0;
  const filtered = Boolean(activeTag || search);
  const first = articleQuery.data?.pages[0]?.page ?? 1;
  const next = (articleQuery.data?.pages.at(-1)?.page ?? first) + 1;
  const totalPublished = filtered ? initialArticles?.total : articleQuery.data?.pages[0]?.total;
  const loading = articleQuery.isLoading;
  const errorMessage = articleQuery.error?.message;

  return (
    <main className={`paper-handwriting ${styles.page ?? ''}`}>
      <section className={`paper-hero ${styles.hero ?? ''}`} aria-labelledby="blog-title">
        <div className={`${styles.container ?? ''} ${styles.heroInner ?? ''}`}>
          <div>
            <h1 id="blog-title" className={`paper-hero-title paper-art-heading ${styles.title ?? ''}`}>
              <span className="paper-title-label">Blog</span>
              <PaperTitleArt name="blog" />
            </h1>
            <p className="mt-4 text-base leading-[1.6] text-text-muted">记录技术、工程实践和学习过程</p>
            {totalPublished !== undefined && (
              <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem] text-text-muted">
                <span className={styles.badge}>{totalPublished} 篇文章</span>
                <span>· 持续创作中</span>
              </p>
            )}
          </div>
          <BlogCat />
        </div>
      </section>

      <section className={`${styles.container ?? ''} py-6 sm:py-9`} aria-label="文章列表">
        <div className={styles.toolbar}>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="按主标签筛选">
            <button
              type="button"
              onClick={() => { setActiveTag(null); }}
              className={styles.pill}
              aria-pressed={activeTag === null}
            >
              <BlogIcon path={allIcon} />
              全部
              {totalPublished !== undefined && <span>{totalPublished}</span>}
            </button>
            {orderedTags.map((t) => {
              const active = activeTag === t.name;
              return (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => { setActiveTag(active ? null : t.name); }}
                  className={styles.pill}
                  aria-pressed={active}
                >
                  <BlogIcon path={tagIcons.get(t.name) ?? tagIcon} />
                  {t.name}
                  <span>{t.count}</span>
                </button>
              );
            })}
          </div>
          <label className={styles.searchField}>
            <BlogIcon path={searchIcon} />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => { setSearchInput(e.target.value); }}
              onCompositionStart={() => { setIsComposing(true); }}
              onCompositionEnd={(e) => {
                setSearchInput(e.currentTarget.value);
                setIsComposing(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isComposing && !e.nativeEvent.isComposing) setSearch(searchInput.trim());
              }}
              aria-label="搜索文章标题"
              placeholder="搜索文章标题"
              className={styles.search}
            />
          </label>
          {isAdmin && (
            <Link
              href="/admin/new"
              className="shrink-0 justify-self-start rounded-md bg-accent px-4 py-1.5 text-sm font-semibold text-[var(--color-on-accent)] transition-opacity hover:opacity-90"
            >
              + 写文章
            </Link>
          )}
        </div>

        {/* 加载中 */}
        {loading && <p className="py-8 text-center text-text-muted">文章加载中…</p>}

        {/* 加载失败 */}
        {!loading && errorMessage && (
          <div className="rounded-lg border border-[var(--color-border-light)] bg-bg-alt p-6">
            <p className="mb-1 font-semibold text-[var(--color-text)]">文章加载失败</p>
            <p className="text-sm text-text-muted">{errorMessage}</p>
            {articleQuery.isError && (
              <button type="button" className="mt-3 cursor-pointer text-sm text-accent"
                disabled={articleQuery.isFetching}
                onClick={() => { void (articleQuery.isFetchNextPageError ? articleQuery.fetchNextPage() : articleQuery.refetch()); }}>
                {articleQuery.isFetching ? '正在重试…' : '重新加载'}
              </button>
            )}
          </div>
        )}

        {/* 空列表 */}
        {!loading && !errorMessage && articles.length === 0 && (
          <p className="py-8 text-center text-text-muted">
            {search ? `没有找到与「${search}」相关的文章。` : '暂无文章，敬请期待。'}
          </p>
        )}

        {/* 文章列表 */}
        <div className="grid gap-3" aria-busy={loading}>
          {articles.map((post) => (
            <Link key={post.id} href={`/blog/${post.id}`} prefetch={false} aria-labelledby={`blog-post-${post.id}`} className={styles.articleLink}>
              <article className={styles.article}>
                <div className={styles.articleMeta}>
                  <time dateTime={post.date} className={styles.date}>
                    <span>{post.date.slice(0, 4)}</span>
                    <strong>{post.date.slice(5)}</strong>
                  </time>
                  {post.readingMinutes ? (
                    <span className={styles.readingTime}>阅读时长：{post.readingMinutes}分钟</span>
                  ) : null}
                </div>
                <div className="min-w-0">
                  <h2 id={`blog-post-${post.id}`} className="paper-handwriting text-xl leading-snug [overflow-wrap:anywhere]">
                    {post.title}
                  </h2>
                  {post.excerpt && <p className="mt-1.5 text-[0.8125rem] leading-normal text-text-muted [overflow-wrap:anywhere]">{post.excerpt}</p>}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className={styles.badge}>
                      <BlogIcon path={tagIcons.get(post.primaryTag.name) ?? tagIcon} />
                      {post.primaryTag.name}
                    </span>
                    {post.subTags.map((t) => (
                      <span className={styles.badge} key={t}>{t}</span>
                    ))}
                  </div>
                </div>
                {post.cover && (
                  <SafeImg
                    src={post.cover}
                    alt=""
                    sizes="(min-width: 960px) 232px, (min-width: 768px) 22vw, (min-width: 640px) 300px, 88vw"
                    thumbnail
                    fallbackText=""
                    className={styles.cover}
                  />
                )}
              </article>
            </Link>
          ))}
        </div>

        {(articleQuery.hasNextPage || first > 1) && (
          <nav aria-label="博客分页" className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {!filtered && first > 1 && (
              <a href={blogPath(first - 1)} rel="prev" className="text-sm text-text-muted hover:text-accent">
                上一页
              </a>
            )}
            {articleQuery.hasNextPage && (
              <a
                role={filtered ? 'button' : undefined}
                tabIndex={filtered ? 0 : undefined}
                href={filtered ? undefined : blogPath(next)}
                rel={filtered ? undefined : 'next'}
                aria-disabled={articleQuery.isFetchingNextPage}
                onKeyDown={(event) => {
                  if (filtered && (event.key === 'Enter' || event.key === ' ')) {
                    event.preventDefault();
                    event.currentTarget.click();
                  }
                }}
                onClick={(event) => {
                  if (!filtered && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) return;
                  event.preventDefault();
                  if (!articleQuery.isFetchingNextPage) void articleQuery.fetchNextPage();
                }}
                className={styles.pill}
              >
                {articleQuery.isFetchingNextPage ? '加载中…' : '加载更多文章 ↓'}
              </a>
            )}
          </nav>
        )}
        {total > 0 && (
          <div className={styles.progressGroup}>
            <p role="status">已显示 {articles.length} / {total} 篇</p>
            <progress aria-label="当前列表已显示文章" value={articles.length} max={total} className={styles.progress} />
          </div>
        )}
      </section>
    </main>
  );
}
