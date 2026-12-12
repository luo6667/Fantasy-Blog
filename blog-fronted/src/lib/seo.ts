import type { Metadata } from 'next'

export const SITE_URL = new URL('https://fantasynote.cloud')
export const SITE_AUTHOR = 'Fantasy'
export const SITE_SHARE_IMAGE = '/head.jpg'

export function absoluteSiteUrl(path: string) {
  return new URL(path, SITE_URL).href
}

export function blogMetadata(
  path: string,
  title: string,
  description: string,
  dates?: { publishedTime: string; modifiedTime: string },
  image = SITE_SHARE_IMAGE,
): Metadata {
  const url = absoluteSiteUrl(path)

  return {
    title,
    description,
    alternates: { canonical: url },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
    openGraph: {
      type: dates ? 'article' : 'website',
      siteName: SITE_AUTHOR,
      locale: 'zh_CN',
      url,
      title,
      description,
      images: [image],
      ...dates,
    },
  }
}

export const person = {
  '@type': 'Person',
  '@id': absoluteSiteUrl('/about#author'),
  name: SITE_AUTHOR,
  url: absoluteSiteUrl('/about'),
}
export const website = {
  '@type': 'WebSite',
  '@id': absoluteSiteUrl('/#website'),
  name: 'Fantasy 的个人博客',
  description: '我是全栈工程师 Fantasy，在这里分享 Web 开发经验、AI 应用实践和个人项目的开发过程。',
  url: SITE_URL.href,
  author: person,
  inLanguage: 'zh-CN',
}
