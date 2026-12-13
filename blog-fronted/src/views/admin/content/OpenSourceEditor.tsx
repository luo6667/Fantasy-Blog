import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'

import { type ManagedProject, openSourceApi, type ProjectConfig } from '@/lib/api'

import { Field } from './contentFields'
import { editorBtnAdd, editorBtnDanger, editorBtnGhost } from './useContentEditor'

const key = ['admin', 'open-source'] as const
const statusLabels = { merged: 'Merged', open: 'Open', closed: 'Closed' }
const statusRank = { merged: 0, open: 1, closed: 2, '': 3 }

function compareProjects(a: ManagedProject, b: ManagedProject) {
  if (a.featured !== b.featured) return a.featured ? -1 : 1
  if (a.featured) return 0
  if (a.visible !== b.visible) return a.visible ? -1 : 1
  return statusRank[a.status] - statusRank[b.status] || b.stars - a.stars
}

export default function OpenSourceEditor() {
  const client = useQueryClient()
  const next = useRef(-1)
  const [draft, setDraft] = useState<ManagedProject[] | null>(null)
  const query = useQuery({
    queryKey: key,
    queryFn: openSourceApi.admin,
    refetchInterval: (q) => (!draft && q.state.data?.some((p) => p.pending) ? 5000 : false),
  })
  const change = useMutation({
    mutationFn: (value: number | ProjectConfig[]) =>
      typeof value === 'number' ? openSourceApi.sync(value) : openSourceApi.save(value),
    onSuccess: async (data) => {
      await client.cancelQueries({ queryKey: key })
      client.setQueryData(key, data)
      setDraft(null)
    },
  })
  const rows = [...(draft ?? query.data ?? [])].sort(compareProjects)
  const count = rows.filter((row) => row.featured).length
  function edit(list: ManagedProject[]) {
    change.reset()
    setDraft(list)
  }
  function add() {
    edit([
      {
        id: next.current--,
        link: '',
        intro: '',
        visible: true,
        featured: count < 4,
        stars: 0,
        status: '',
        synced: 0,
        attempted: 0,
        pending: false,
        problem: '',
      },
      ...rows,
    ])
  }
  function move(index: number, delta: number) {
    const list = [...rows]
    const removed = list.splice(index, 1)[0]
    if (removed) list.splice(index + delta, 0, removed)
    edit(list)
  }
  return (
    <section className="rounded-lg border border-[var(--color-border)] bg-surface p-5">
      <h2 className="text-xl font-bold">开源贡献</h2>
      <p className="my-3 text-sm text-text-muted">
        首页精选 {count}/4 ·
        新勾选的项目置顶，可手动调整精选顺序。首个有效精选为蓝色主卡，其余项目按 PR 状态和 Star
        数排序。每个仓库填写一个本人提交的公开 PR，校验通过后展示，每 24 小时同步。
      </p>
      {query.isPending && <p role="status">正在读取项目…</p>}
      {query.isError && (
        <button className={editorBtnGhost} onClick={() => void query.refetch()}>
          读取失败，重试
        </button>
      )}
      {query.data && (
        <fieldset disabled={change.isPending} className="min-w-0">
          {rows.map((row, i) => {
            const update = (patch: Partial<ProjectConfig>) => {
              const updated = { ...row, ...patch }
              if (patch.featured && !row.featured) {
                edit([updated, ...rows.filter((item) => item !== row)])
              } else {
                edit(rows.map((item) => (item === row ? updated : item)))
              }
            }
            return (
              <details
                key={row.id}
                open={row.id < 0}
                className="border-b border-[var(--color-border)] py-3"
              >
                <summary className="cursor-pointer font-semibold [overflow-wrap:anywhere]">
                  {row.link.replace(/^https:\/\/github\.com\//i, '').split('/pull/')[0] || '新项目'}
                  <span className="ml-2 text-xs font-normal text-text-muted">
                    {!row.visible ? '已隐藏' : row.featured ? '首页精选' : '公开'}
                    {row.pending
                      ? ' · 等待同步'
                      : row.problem
                        ? ' · 请检查'
                        : row.status
                          ? ' · ' + statusLabels[row.status] + ' · ★ ' + String(row.stars)
                          : ''}
                  </span>
                </summary>
                <div className="mt-4 grid gap-3">
                  <Field
                    label="GitHub PR 链接"
                    value={row.link}
                    placeholder="https://github.com/owner/repo/pull/123"
                    onChange={(link) => {
                      update({ link })
                    }}
                  />
                  <Field
                    label="项目中文简介（最多 240 字）"
                    textarea
                    value={row.intro}
                    onChange={(intro) => {
                      update({ intro })
                    }}
                  />
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <label>
                      <input
                        type="checkbox"
                        checked={row.visible}
                        onChange={(e) => {
                          update({
                            visible: e.target.checked,
                            featured: e.target.checked && row.featured,
                          })
                        }}
                      />{' '}
                      公开展示
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={row.featured}
                        disabled={!row.visible || (!row.featured && count >= 4)}
                        onChange={(e) => {
                          update({ featured: e.target.checked })
                        }}
                      />{' '}
                      首页精选
                    </label>
                    {row.featured && (
                      <>
                        <button
                          className={editorBtnGhost}
                          disabled={!i}
                          onClick={() => {
                            move(i, -1)
                          }}
                        >
                          上移
                        </button>
                        <button
                          className={editorBtnGhost}
                          disabled={i === count - 1}
                          onClick={() => {
                            move(i, 1)
                          }}
                        >
                          下移
                        </button>
                      </>
                    )}
                    <button
                      className={editorBtnDanger}
                      onClick={() => {
                        if (window.confirm('从本站移除此项目？保存后生效。'))
                          edit(rows.filter((p) => p !== row))
                      }}
                    >
                      移除
                    </button>
                  </div>
                  {row.id > 0 && (
                    <div className="text-xs text-text-muted">
                      <button
                        disabled={!!draft || row.pending}
                        className={editorBtnGhost}
                        onClick={() => {
                          change.mutate(row.id)
                        }}
                      >
                        立即同步
                      </button>
                      {row.synced > 0 &&
                        ' 上次成功 ' + new Date(row.synced * 1000).toLocaleString()}
                      {row.problem && <p role="alert">{row.problem}</p>}
                    </div>
                  )}
                </div>
              </details>
            )
          })}
          <div className="mt-5 flex flex-wrap gap-3">
            <button className={editorBtnAdd} onClick={add}>
              ＋ 添加项目
            </button>
            <button
              className={editorBtnGhost}
              disabled={!!draft || !rows.length}
              onClick={() => {
                change.mutate(0)
              }}
            >
              同步全部
            </button>
            {draft && (
              <button
                className={editorBtnGhost}
                onClick={() => {
                  setDraft(null)
                  change.reset()
                }}
              >
                取消
              </button>
            )}
            <button
              disabled={!draft}
              className="cursor-pointer rounded-md bg-accent px-4 py-2 text-sm text-[var(--color-on-accent)] disabled:opacity-50"
              onClick={() => {
                change.mutate(
                  rows.map(({ link, intro, visible, featured }) => ({
                    link,
                    intro,
                    visible,
                    featured,
                  })),
                )
              }}
            >
              保存开源贡献
            </button>
          </div>
        </fieldset>
      )}
      <p role="status" className="mt-2 text-sm text-text-secondary">
        {change.error?.message ??
          (change.isPending
            ? '正在提交…'
            : change.isSuccess
              ? '已提交，待同步项目将自动刷新。'
              : '')}
      </p>
    </section>
  )
}
