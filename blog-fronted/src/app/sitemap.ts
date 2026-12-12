import type { MetadataRoute } from 'next';

import { articleApi } from '@/lib/api';
import { absoluteSiteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const publicPages = ['/', '/home', '/blog', '/about', '/resume', '/plan'];
  const urls = new Map<string, MetadataRoute.Sitemap[number]>(
    publicPages.map((path) => {
      const url = absoluteSiteUrl(path);
      return [url, { url }];
    }),
  );

  for (let page = 1; ; page++) {
    const { list, total, pageSize } = await articleApi.list({ page, pageSize: 50 });
    for (const article of list) {
      const url = absoluteSiteUrl(`/blog/${encodeURIComponent(article.id)}`);
      urls.set(url, { url, lastModified: article.updatedAt });
    }
    if (list.length === 0 || page * pageSize >= total) break;
  }

  return [...urls.values()];
}
