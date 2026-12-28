import { useQueries, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { ApiError, articleApi } from '@/lib/api';
import { articleKeys } from '@/lib/queryKeys';

import { editorBtnGhost, editorInputClass } from './useContentEditor';

const pageSize = 5;

export default function PlanArticlePicker({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState<{ title: string; page: number }>();
  const title = search?.title ?? '';
  const page = search?.page ?? 1;
  const candidates = useQuery({
    queryKey: [...articleKeys.list(null), 'plan', title, page],
    queryFn: () => articleApi.list({ title, page, pageSize }),
    enabled: search !== undefined,
  });
  const selected = useQueries({
    queries: ids.map((id) => ({
      queryKey: articleKeys.detail(id),
      queryFn: () => articleApi.detail(id),
      retry: false,
    })),
  });

  function move(from: number, to: number) {
    const moved = ids[from];
    if (moved === undefined || to < 0 || to >= ids.length) return;
    const next = ids.filter((id) => id !== moved);
    next.splice(to, 0, moved);
    onChange(next);
  }

  return (
    <div className="space-y-3">
      {ids.length ? (
        <ol aria-label="已选文章" className="divide-y divide-[var(--color-border-light)]">
          {ids.map((id, index) => {
            const article = selected[index];
            const missing = article?.error instanceof ApiError && article.error.status === 404;
            const label = article?.data?.title ?? candidates.data?.list.find((post) => post.id === id)?.title
              ?? (missing ? '文章已删除' : article?.isError ? '暂时无法读取文章' : '正在读取文章…');
            return (
              <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="break-words">{index + 1}. {label}</span>
                <div className="flex flex-wrap gap-1">
                  <button type="button" className={editorBtnGhost} disabled={index === 0} aria-label={`上移 ${label}`} onClick={() => { move(index, index - 1); }}>上移</button>
                  <button type="button" className={editorBtnGhost} disabled={index === ids.length - 1} aria-label={`下移 ${label}`} onClick={() => { move(index, index + 1); }}>下移</button>
                  <button type="button" className={editorBtnGhost} aria-label={`移除 ${label}`} onClick={() => { onChange(ids.filter((item) => item !== id)); }}>移除</button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : <p className="text-sm text-text-muted">还没有关联文章。</p>}
      <form role="search" aria-label="搜索可关联文章" className="flex gap-2" onSubmit={(event) => {
        event.preventDefault();
        setSearch({ title: searchInput.trim(), page: 1 });
      }}>
        <input type="search" value={searchInput} onChange={(event) => { setSearchInput(event.target.value); }} aria-label="文章标题" placeholder="搜索已发布文章" className={`${editorInputClass} min-w-0`} />
        <button type="submit" className={editorBtnGhost}>搜索</button>
      </form>
      {search && (
        <>
          {candidates.isPending && <p className="text-sm text-text-muted">正在搜索…</p>}
          {candidates.isError && <p role="alert" className="text-sm text-red-500">{candidates.error.message}</p>}
          {candidates.data?.list.length === 0 && <p className="text-sm text-text-muted">没有匹配的文章。</p>}
          <ul>
            {candidates.data?.list.map((post) => {
              const isSelected = ids.includes(post.id);
              return (
                <li key={post.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                  <span className="min-w-0 break-words">{post.title}</span>
                  <button type="button" className={editorBtnGhost} disabled={isSelected} aria-label={`${isSelected ? '已选' : '关联'} ${post.title}`} onClick={() => { onChange([...ids, post.id]); }}>
                    {isSelected ? '已选' : '关联'}
                  </button>
                </li>
              );
            })}
          </ul>
          {candidates.data && candidates.data.total > pageSize && (
            <div className="flex items-center gap-2">
              <button type="button" className={editorBtnGhost} disabled={page === 1} onClick={() => { setSearch({ title, page: page - 1 }); }}>上一页</button>
              <span className="text-sm text-text-muted">第 {page} 页</span>
              <button type="button" className={editorBtnGhost} disabled={page * pageSize >= candidates.data.total} onClick={() => { setSearch({ title, page: page + 1 }); }}>下一页</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
