import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { type PointerEvent, useMemo, useState } from 'react'

import { getVisitorStats, type VisitorRange, type VisitorStats } from '@/lib/api'

const clock = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})
const calendar = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai' })

function comparison({ today, yesterday }: VisitorStats) {
  if (yesterday === null) return '昨日未统计'
  if (!yesterday) return '昨日全天 0 人'
  const change = (today - yesterday) / yesterday
  const percent = change.toLocaleString('zh-CN', {
    style: 'percent',
    signDisplay: 'exceptZero',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  return `昨日全天 ${yesterday.toLocaleString()} 人 · ${percent}`
}

function describe(point: VisitorStats['trend'][number]) {
  return `${point.date} · ${point.count === null ? '未统计' : point.count.toLocaleString() + ' 人'}`
}

function VisitorTrend({ trend }: Pick<VisitorStats, 'trend'>) {
  const [active, setActive] = useState<number | null>(null)
  const last = trend.length - 1
  const { ceiling, line, firstDay } = useMemo(() => {
    const max = trend.reduce((peak, point) => Math.max(peak, point.count ?? 0), 2)
    const ceiling = Math.ceil(max / 2) * 2
    const line = trend
      .flatMap(({ count }, index) =>
        count === null ? [] : [`${String(index)},${String(100 - (count / ceiling) * 100)}`],
      )
      .join(' ')
    return { ceiling, line, firstDay: trend.findIndex((point) => point.count !== null) }
  }, [trend])
  const selected = active ?? last
  const current = trend[selected]
  const span = Math.max(1, last)
  const tickCount = Math.min(trend.length, trend.length === 7 ? 7 : 5)
  const ticks = Array.from({ length: tickCount }, (_, index) =>
    Math.round((index * last) / Math.max(1, tickCount - 1)),
  )
  const showYear = trend[0]?.date.slice(0, 4) !== trend[last]?.date.slice(0, 4)

  if (!current) return null

  function selectDate(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    const index = Math.round(((event.clientX - bounds.left) / bounds.width) * last)
    setActive(Math.min(last, Math.max(0, index)))
  }

  return (
    <div className="mt-2">
      <div className="mb-4 flex flex-wrap justify-end gap-2 text-xs tabular-nums text-text-secondary">
        {firstDay > 0 && <span className="mr-auto text-text-muted">灰色区域未统计</span>}
        <span>{describe(current)}</span>
      </div>
      <div className="flex items-stretch gap-3 text-xs tabular-nums text-text-muted">
        <div className="flex h-32 flex-col justify-between text-right leading-none">
          {[ceiling, ceiling / 2, 0].map((value) => (
            <span key={value}>{value.toLocaleString()}</span>
          ))}
        </div>
        <div
          className="relative my-1.5 mr-4 min-w-0 flex-1 touch-pan-y focus-within:outline focus-within:outline-accent"
          onPointerMove={selectDate}
          onPointerDown={selectDate}
        >
          {firstDay > 0 && (
            <div
              className="absolute h-full bg-bg-alt"
              style={{ width: String((100 * (firstDay - 0.5)) / span) + '%' }}
            />
          )}
          {[0, 50, 100].map((top) => (
            <div
              key={top}
              className="absolute w-full border-t border-dashed border-[var(--color-border)]"
              style={{ top: String(top) + '%' }}
            />
          ))}
          <svg
            className="absolute size-full text-accent"
            viewBox={`0 0 ${String(span)} 100`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline
              points={line}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <input
            type="range"
            min={0}
            max={last}
            value={selected}
            aria-label="按日期查看访客数"
            aria-valuetext={describe(current)}
            className="pointer-events-none absolute inset-0 size-full opacity-0"
            onChange={(event) => {
              setActive(event.currentTarget.valueAsNumber)
            }}
          />
          {trend.length <= 30 &&
            trend.map(
              ({ date, count }, index) =>
                count !== null && (
                  <span
                    key={date}
                    className="pointer-events-none absolute size-1.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-accent"
                    style={{
                      left: `${String((100 * index) / span)}%`,
                      bottom: `${String((100 * count) / ceiling)}%`,
                    }}
                  />
                ),
            )}
          {current.count !== null && (
            <span
              className="pointer-events-none absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-accent ring-4 ring-accent-soft"
              style={{
                left: `${String((100 * selected) / span)}%`,
                bottom: `${String((100 * current.count) / ceiling)}%`,
              }}
            />
          )}
          {ticks.map((index, tick) => (
            <span
              key={index}
              className={`absolute top-full mt-3 whitespace-nowrap text-[11px] ${index === last && last > 0 ? '-translate-x-full' : index > 0 ? '-translate-x-1/2' : ''} ${tick % 2 === 1 && index !== last ? 'hidden sm:inline' : ''}`}
              style={{ left: `${String((100 * index) / span)}%` }}
            >
              {trend[index]?.date.slice(showYear ? 0 : 5).replaceAll('-', '/')}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function VisitorOverview() {
  const [days, setDays] = useState<VisitorRange>(7)
  const { data, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: ['admin', 'visitor-stats', days],
    queryFn: ({ signal }) => getVisitorStats(days, signal),
    placeholderData: keepPreviousData,
    refetchInterval: 15000,
    refetchOnWindowFocus: 'always',
    staleTime: 0,
    retry: false,
  })
  const metrics = data && [
    { name: '当前在线', count: data.online, hint: '近 90 秒有活动' },
    { name: '今日访客', count: data.today, hint: comparison(data) },
    {
      name: '累计访客',
      count: data.total,
      hint: calendar.format(new Date(data.startedAt)) + ' 起 · 按日去重',
    },
    { name: '累计浏览量', count: data.pageViews, hint: '页面浏览次数' },
  ]

  return (
    <section className="mb-8" aria-label="全站访客统计">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">全站访客</h2>
        {data && (
          <span className="text-xs tabular-nums text-text-muted">
            北京时间 {clock.format(new Date(data.generatedAt))} 更新
          </span>
        )}
      </div>
      {isError && (
        <p role="status" className="mb-3 text-sm text-text-secondary">
          {data ? '刷新失败，当前显示上次数据。' : '暂时无法加载访客统计。'}
          <button type="button" className="cursor-pointer font-semibold text-accent hover:text-[var(--color-text)]" onClick={() => void refetch()}>
            重试
          </button>
        </p>
      )}
      {!data && !isError && (
        <div className="h-80 rounded-lg bg-bg-alt p-4 text-sm text-text-muted" role="status">
          正在加载访客统计…
        </div>
      )}
      {data && (
        <>
          <dl className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {metrics?.map((metric) => (
              <div
                key={metric.name}
                className="rounded-lg border border-[var(--color-border-light)] bg-surface px-4 py-3"
              >
                <dt className="flex items-center gap-2 text-sm text-text-secondary">
                  {metric.name === '当前在线' && (
                    <span
                      className={`size-2 rounded-full ${isError ? 'bg-text-muted' : 'bg-[var(--color-success)] motion-safe:animate-pulse'}`}
                    />
                  )}
                  {metric.name}
                </dt>
                <dd className="my-1 text-2xl font-bold tabular-nums">
                  {metric.count.toLocaleString()}
                </dd>
                <dd className="text-xs text-text-muted">{metric.hint}</dd>
              </div>
            ))}
          </dl>
          <div className="rounded-lg border border-[var(--color-border-light)] bg-surface px-4 pt-4 pb-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">每日访客趋势</h3>
              <div className="flex gap-1 text-xs">
                {([7, 30, 'all'] as const).map((range) => (
                  <button
                    key={range}
                    type="button"
                    aria-pressed={days === range}
                    onClick={() => {
                      setDays(range)
                    }}
                    className="cursor-pointer rounded-md px-2.5 py-2 text-text-muted hover:bg-bg-alt aria-pressed:bg-accent-soft aria-pressed:text-accent"
                  >
                    {range === 'all' ? '全部' : `近 ${String(range)} 天`}
                  </button>
                ))}
              </div>
            </div>
            {isPlaceholderData ? (
              <p className="h-40 pt-4 text-sm text-text-muted" role="status">
                正在加载趋势…
              </p>
            ) : (
              <VisitorTrend
                key={`${String(days)}:${data.trend[0]?.date ?? ''}`}
                trend={data.trend}
              />
            )}
          </div>
        </>
      )}
    </section>
  )
}
