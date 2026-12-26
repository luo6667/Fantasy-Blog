import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

import bundleAnalyzer from '@next/bundle-analyzer';
import type { NextConfig } from 'next';

function mediaVersion(ext: string) {
  const hash = createHash('sha256');
  for (const file of readdirSync('public/media').sort()) {
    if (file.endsWith(ext)) hash.update(readFileSync('public/media/' + file));
  }
  return hash.digest('hex').slice(0, 12);
}

/**
 * 📘 next.config.ts —— Next.js 16 配置文件（技术栈：App Router + Turbopack + React 19）
 *
 * 本项目的核心架构是「前后端分离」：
 * - 前端(Next.js)只负责渲染页面，所有数据接口都在 Go 后端(blog-server)；
 * - rewrites 把 /api 与 /uploads 同源代理到后端 —— 浏览器里请求 /api/... 完全无跨域，
 *   前端代码里看不到后端地址；
 * - 后端地址由 API_TARGET 环境变量指定（开发默认 http://localhost:4000）。
 */
const API_TARGET = process.env.API_TARGET ?? 'http://localhost:4000';

/**
 * 局域网预览：Next dev 默认只信任 localhost，从 `192.168.x.x:3000` 打开时
 * 会拦截 /_next 开发资源，页面只剩服务端渲染的骨架。
 * 用 DEV_ORIGINS（逗号分隔的主机名，允许 `*.lan` 这类通配）放行。
 */
const DEV_ORIGINS = (process.env.DEV_ORIGINS ?? '192.168.31.85')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  // 构建在 CI 完成，服务器只跑产物：standalone 把运行所需的最小 node_modules 一起打进去
  output: 'standalone',
  env: {
    VIDEO_VERSION: mediaVersion('.mp4'),
    POSTER_VERSION: mediaVersion('.webp'),
  },
  reactCompiler: true,
  reactStrictMode: true,
  devIndicators: false,
  allowedDevOrigins: DEV_ORIGINS,
  headers() {
    return Promise.resolve([
      { source: '/:group(avatars|reactions)/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
      { source: '/images/desk-cat/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: '/images/hero-lettering/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: '/images/site-icons.svg', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      {
        source: '/media/:file*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }],
      },
      {
        source: '/media/:file*',
        has: [{ type: 'query', key: 'v', value: '[a-f0-9]{12}' }],
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]);
  },
  rewrites() {
    return [
      { source: '/:key([a-zA-Z0-9-]{8,128}).txt', destination: API_TARGET + '/api/indexnow/:key' },
      // API 与上传文件代理到 Go 后端
      { source: '/api/:path*', destination: `${API_TARGET}/api/:path*` },
      { source: '/uploads/:path*', destination: `${API_TARGET}/uploads/:path*` },
    ];
  },
};

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
  openAnalyzer: false,
});

export default withBundleAnalyzer(nextConfig);
