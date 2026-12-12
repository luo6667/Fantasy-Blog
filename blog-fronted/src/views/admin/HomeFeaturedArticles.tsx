import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useSiteContentQuery, useUpdateSiteContentMutation } from '@/hooks/queries';
import { ApiError, articleApi } from '@/lib/api';
import { HOME_FEATURED_ARTICLES, MAX_HOME_ARTICLES, readFeaturedArticleIds } from '@/lib/homeFeaturedArticles';
import { articleKeys, siteContentKeys } from '@/lib/queryKeys';

const pageSize = 5;
const buttonClass = 'rounded-md border border-[var(--color-border)] px-2.5 py-1 text-sm transition-colors hover:border-accent disabled:cursor-not-allowed disabled:opacity-50';

export default function HomeFeaturedArticles() {
  const queryClient = useQueryClient();
  const settings = useSiteContentQuery(HOME_FEATURED_ARTICLES);
  const update = useUpdateSiteContentMutation();
  const [draft, setDraft] = useState<string[] | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [{ title, page }, setSearch] = useState({ title: '', page: 1 });
  const saved = readFeaturedArticleIds(settings.data?.value);
  const selected = draft ?? saved;
  const changed = selected.join(',') !== saved.join(',');

  const candidates = useQuery({
    queryKey: [...articleKeys.list(null), 'featured', title, page],
    queryFn: () => articleApi.list({ title, page, pageSize }),
  });
  const selectedArticles = useQueries({
    queries: selected.map((id) => ({
      queryKey: articleKeys.detail(id),
      queryFn: () => articleApi.detail(id),
      retry: false,
    })),
  });

  function move(from: number, to: number) {
    const first = selected[from];
    const second = selected[to];
    if (!first || !second) return;
    const next = [...selected];
    [next[from], next[to]] = [second, first];
    setDraft(next);
  }

  function save() {
    update.mutate(
      { key: HOME_FEATURED_ARTICLES, value: selected },
      {
        onSuccess: (item) => {
          queryClient.setQueryData(siteContentKeys.byKey(HOME_FEATURED_ARTICLES), item);
          setDraft(null);
        },
      },
    );
  }

  return (
    <section aria-labelledby="home-featured-title" className="mb-10 rounded-lg border border-[var(--color-border-light)] bg-surface p-4 sm:p-6">
      <h2 id="home-featured-title" className="text-xl font-bold">首页精选</h2>
      <p className="mt-1 text-sm text-text-muted">最多选择三篇并调整顺序，空位由最新文章补齐。</p>
      {settings.isPending && <p className="mt-4 text-sm text-text-muted">正在读取首页精选…</p>}
      {settings.error && <p role="alert" className="mt-4 text-sm text-red-500">{settings.error.message}</p>}
      {settings.data && (
        <fieldset disabled={update.isPending} className="mt-4 min-w-0 space-y-4">
          {selected.length > 0 && (
            <ol aria-label="已选文章" className="divide-y divide-[var(--color-border-light)]">
              {selected.map((id, index) => {
                const article = selectedArticles[index];
                const position = String(index + 1);
                const missing = article?.error instanceof ApiError && article.error.status === 404;
                const label = article?.data?.title ?? candidates.data?.list.find((post) => post.id === id)?.title
                  ?? (missing ? '文章已删除' : article?.isError ? '暂时无法读取文章' : '正在读取文章…');
                return (
                  <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="min-w-0 break-words"><span className="mr-2 text-text-muted">{index + 1}.</span>{label}</span>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" className={buttonClass} disabled={index === 0} onClick={() => { move(index, index - 1); }} aria-label={`上移第 ${position} 篇文章`}>上移</button>
                      <button type="button" className={buttonClass} disabled={index === selected.length - 1} onClick={() => { move(index, index + 1); }} aria-label={`下移第 ${position} 篇文章`}>下移</button>
                      <button type="button" className={buttonClass} onClick={() => { setDraft(selected.filter((item) => item !== id)); }} aria-label={`移除第 ${position} 篇文章`}>移除</button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          <form
            role="search"
            aria-label="搜索可选文章"
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setSearch({ title: searchInput.trim(), page: 1 });
            }}
          >
            <input
              type="search"
              aria-label="文章标题"
              placeholder="搜索文章标题"
              value={searchInput}
              onChange={(event) => { setSearchInput(event.target.value); }}
              className="min-w-0 flex-1 rounded-md border border-[var(--color-border)] bg-surface px-3 py-1.5 text-sm"
            />
            <button type="submit" className={buttonClass}>搜索</button>
          </form>
          {candidates.isPending && <p className="text-sm text-text-muted">正在加载文章…</p>}
          {candidates.error && <p role="alert" className="text-sm text-red-500">{candidates.error.message}</p>}
          {candidates.data?.list.length === 0 && <p className="text-sm text-text-muted">没有匹配的文章。</p>}
          <ul aria-label="可选文章" className="divide-y divide-[var(--color-border-light)]">
            {candidates.data?.list.map((post) => {
              const isSelected = selected.includes(post.id);
              return (
                <li key={post.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 break-words">{post.title}</span>
                  <button
                    type="button"
                    aria-label={isSelected ? `已选 ${post.title}` : `选择 ${post.title}`}
                    disabled={isSelected || selected.length === MAX_HOME_ARTICLES}
                    onClick={() => { setDraft([...selected, post.id]); }}
                    className={`${buttonClass} shrink-0`}
                  >
                    {isSelected ? '已选' : '选择'}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button type="button" disabled={page === 1} onClick={() => { setSearch({ title, page: page - 1 }); }} className={buttonClass}>上一页</button>
              <span className="text-sm text-text-muted">第 {page} 页</span>
              <button
                type="button"
                disabled={!candidates.data || page * pageSize >= candidates.data.total}
                onClick={() => { setSearch({ title, page: page + 1 }); }}
                className={buttonClass}
              >下一页</button>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" disabled={selected.length === 0} onClick={() => { setDraft([]); }} className={buttonClass}>清空</button>
              <button
                type="button"
                disabled={!changed}
                onClick={save}
                className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)] disabled:opacity-50"
              >{update.isPending ? '保存中…' : '保存首页精选'}</button>
            </div>
          </div>
          {update.error && <p role="alert" className="text-sm text-red-500">{update.error.message}</p>}
          {update.isSuccess && !changed && <p role="status" className="text-sm text-text-muted">首页精选已保存。</p>}
        </fieldset>
      )}
    </section>
  );
}
