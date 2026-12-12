import { AntdRegistry } from '@ant-design/nextjs-registry';
import { dehydrate, HydrationBoundary, QueryClient } from '@tanstack/react-query';

import { siteContentApi } from '@/lib/api';
import { siteContentKeys } from '@/lib/queryKeys';
import { blogMetadata } from '@/lib/seo';
import { SITE_CONTENT_FALLBACKS } from '@/lib/siteContentFallbacks';
import Plan from '@/views/plan';

/** 规划页 SEO（服务端渲染） */
export const metadata = blogMetadata('/plan', '规划 · Fantasy', '个人成长与学习路线图：阶段目标、当前进展与长期方向');

export const dynamic = 'force-dynamic';

/**
 * /plan 页面（服务端组件 + react-query SSR 预取）：
 * - 规划内容来自公开接口 /api/site-content/plan，服务端 prefetch 后经 HydrationBoundary 注入，
 *   客户端 Plan 组件（useSiteContentQuery 同 queryKey）直接命中缓存，首屏无 loading；
 * - 运行时从后端读取，避免本地/CI 构建无法访问后端时把默认路线写入静态产物；
 * - 后端未启动 / 查询失败时吞掉错误，客户端 useQuery 会自行加载并回退默认常量。
 */
export default async function PlanPage() {
  const qc = new QueryClient();
  await qc
    .query({
      queryKey: siteContentKeys.byKey('plan'),
      queryFn: () => siteContentApi.get('plan'),
      // 后端刚启动或短暂抖动时重试，避免把默认常量注水给客户端造成 hydration 不一致
      retry: 2,
      retryDelay: 300,
    })
    .catch(() => {
      // 后端未启动 / 查询失败：写入默认值，避免服务端与客户端首屏不一致
      qc.setQueryData(siteContentKeys.byKey('plan'), SITE_CONTENT_FALLBACKS.plan);
    });

  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <AntdRegistry>
        <Plan />
      </AntdRegistry>
    </HydrationBoundary>
  );
}
