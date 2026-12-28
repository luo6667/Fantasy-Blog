import '@/index.css';
import '@/paper-hero.css';

import type { Metadata } from 'next';
import { Outfit } from 'next/font/google';
import localFont from 'next/font/local';

import VisitorHeartbeat from '@/components/VisitorHeartbeat';
import { SITE_AUTHOR, SITE_SHARE_IMAGE, SITE_URL, website } from '@/lib/seo';

/**
 * 📘 app/layout.tsx —— 根布局（Server Component，无 'use client'）
 *
 * App Router 约定：layout.tsx 包裹所有页面，这里是全站 HTML 骨架，四个技术要点：
 * - next/font：Outfit 字体构建时自托管，零运行时字体请求（消除 FOUT/FOIT）；
 * - metadata 导出：静态 SEO 信息（标题/描述/OG 图），服务端渲染直接输出到 HTML；
 * - 主题初始化：beforeInteractive 内联脚本在 React 加载前同步 <html data-theme>，
 *   避免暗色用户首屏闪白（读 localStorage）；
 * - 数据查询和组件库的 Provider 放在使用它们的路由，减少封面页的脚本请求。
 */
const outfit = Outfit({
  subsets: ['latin'],
  weight: 'variable',
  variable: '--font-outfit',
  display: 'swap',
});

const siteHandwriting = localFont({
  src: '../../public/font/site-handwriting.ttf',
  variable: '--font-site-handwriting',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: website.name,
  description: website.description,
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      ...['32', '48', '192'].map((size) => ({
        url: `/avatars/${size}.png`, sizes: `${size}x${size}`, type: 'image/png',
      })),
    ],
    apple: '/avatars/180.png',
  },
  openGraph: {
    siteName: SITE_AUTHOR,
    title: website.name,
    description: website.description,
    images: [SITE_SHARE_IMAGE],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" className={`${outfit.variable} ${siteHandwriting.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#faf9f7" />
        <meta name="color-scheme" content="light dark" />
      </head>
      <body>
        {children}
        <VisitorHeartbeat />
      </body>
    </html>
  );
}
