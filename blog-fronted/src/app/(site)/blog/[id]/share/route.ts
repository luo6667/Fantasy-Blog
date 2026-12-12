import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { ImageResponse } from 'next/og';
import sharp from 'sharp';

import { ApiError, articleApi } from '@/lib/api';
import { SITE_URL } from '@/lib/seo';

import ShareCard from './ShareCard';

const size = { width: 1200, height: 630 };

async function background(cover?: string) {
  if (!cover) return;
  try {
    const url = new URL(cover, SITE_URL);
    if (url.origin !== SITE_URL.origin || !/^\/uploads\/[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g)$/i.test(url.pathname)) return;

    const target = process.env.API_TARGET ?? 'http://127.0.0.1:4000';
    const response = await fetch(new URL(url.pathname, target), {
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok || Number(response.headers.get('content-length')) > 8 * 1024 * 1024) return;
    const bytes = await response.arrayBuffer();
    const jpeg = await sharp(bytes, { limitInputPixels: 25000000 })
      .rotate()
      .resize({ ...size, fit: 'cover' })
      .jpeg()
      .toBuffer();
    return 'data:image/jpeg;base64,' + jpeg.toString('base64');
  } catch {
    return undefined;
  }
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const article = await articleApi.detail(id);
    const [cover, latin, chinese] = await Promise.all([
      background(article.cover),
      readFile(path.join(process.cwd(), 'public/font/noto-latin.woff')),
      readFile(path.join(process.cwd(), 'public/font/noto-chinese-simplified.woff')),
    ]);
    return new ImageResponse(ShareCard({ title: article.title, tag: article.primaryTag.name, cover }), {
      ...size,
      fonts: [
        { name: 'Noto', data: latin, weight: 700 },
        { name: 'Noto SC', data: chinese, weight: 700 },
      ],
      headers: { 'Cache-Control': 'public, max-age=300, s-maxage=3600' },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return new Response(null, { status: 404 });
    throw error;
  }
}
