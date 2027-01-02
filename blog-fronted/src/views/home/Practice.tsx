import GitHubContributions from '@/components/common/GitHubContributions'
import { getHomeContributions } from '@/lib/publicContentCache'

export default async function Practice() {
  const data = await getHomeContributions().catch(() => null)

  return (
    <div id="home-contributions" className="min-h-44">
      {data ? (
        <GitHubContributions
          data={data}
          className="min-w-0 w-full border-[var(--home-border)] bg-[var(--home-card)]"
        />
      ) : (
        <div className="rounded-lg border border-[var(--home-border)] bg-[var(--home-card)] p-4 sm:p-5">
          <h2 className="paper-handwriting text-lg">代码足迹</h2>
          <p className="mt-2 text-xs text-text-muted">暂时无法获取贡献记录</p>
        </div>
      )}
    </div>
  )
}
