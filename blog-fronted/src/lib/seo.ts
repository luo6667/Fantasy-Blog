import type { Metadata } from 'next';

export const SITE_URL = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://fantasynote.cloud');
export const SITE_AUTHOR = 'Fantasy';
export const SITE_SHARE_IMAGE = '/head.jpg';

export function absoluteSiteUrl(path: string) {
  return new URL(path, SITE_URL).href;
}

export function blogMetadata(
  path: string,
  title: string,
  description: string,
  dates?: { publishedTime: string; modifiedTime: string },
): Metadata {
  const url = absoluteSiteUrl(path);

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: dates ? 'article' : 'website',
      siteName: SITE_AUTHOR,
      locale: 'zh_CN',
      url,
      title,
      description,
      images: [SITE_SHARE_IMAGE],
      ...dates,
    },
  };
}
