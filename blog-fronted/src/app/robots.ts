import type { MetadataRoute } from 'next';

import { absoluteSiteUrl } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: ['Googlebot', 'OAI-SearchBot', '*'],
      allow: '/',
      disallow: '/api/',
    },
    sitemap: absoluteSiteUrl('/sitemap.xml'),
  };
}
