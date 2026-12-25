'use client';

import Image from 'next/image';
import { useState } from 'react';

import { SITE_URL } from '@/lib/seo';

function responsiveSources(src: string, thumbnail: boolean) {
  if (src === '/avatars/320.webp' || src === '/avatars/288.webp') {
    return `/avatars/160.webp 160w, ${src} ${src.endsWith('/288.webp') ? '288' : '320'}w`;
  }
  if (!src.startsWith('/uploads/') && !src.startsWith(SITE_URL.origin + '/uploads/')) return;
  const url = new URL(src, SITE_URL);
  const width = Number(url.searchParams.get('w'));
  if (!/^\/uploads\/[\w.-]+\.webp$/.test(url.pathname) ||
      url.searchParams.get('optimized') !== '1' || !Number.isSafeInteger(width) || width <= 0) return;
  const widths = thumbnail ? [192, 320, 480] : [480, 960];
  const candidates = widths.filter((w) => w < width);
  if (!thumbnail || width <= 480) candidates.push(width);
  return candidates.map((w) => {
    url.searchParams.set('w', String(w));
    return `${url.pathname}${url.search} ${String(w)}w`;
  }).join(', ');
}

/**
 * 图片加载兜底组件（基于 next/image）
 *
 * 图片（尤其是 /uploads/ 下由后端托管的封面图）加载失败时，
 * 用占位色块 + 图标代替碎图，避免影响布局与观感。
 *
 * 尺寸由外部 className 控制（如 h-14 w-20 rounded-lg），内部使用
 * next/image 的 fill 模式，父容器需提供宽高（固定尺寸或 aspect-*）。
 * object-cover 已内置；border / rounded / shadow 等装饰类放在 className 上即可。
 */
interface SafeImgProps {
  src?: string | null;
  alt?: string;
  /** 应用到外层容器的类（尺寸/圆角/边框/阴影等），如 h-14 w-20 rounded-lg */
  className?: string;
  /** 加载失败时的占位提示文案（默认 🖼） */
  fallbackText?: string;
  /** 是否优先加载（首屏大图可传 true） */
  priority?: boolean;
  /** next/image 的 sizes 提示（宽度不固定时建议传，用于生成合理 srcset） */
  sizes?: string;
  /** 列表和预览只需小尺寸。 */
  thumbnail?: boolean;
}

export default function SafeImg({
  src,
  alt,
  className,
  fallbackText = '🖼',
  priority,
  sizes,
  thumbnail = false,
}: SafeImgProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  // 无图 / 加载失败：渲染占位块（沿用传入的尺寸类）
  if (!src || failed) {
    return (
      <span
        role="img"
        aria-label={alt ?? '图片'}
        className={`flex items-center justify-center bg-bg-alt text-text-muted/60 ${className ?? ''}`}
      >
        <span className="text-lg leading-none" aria-hidden>
          {fallbackText}
        </span>
      </span>
    );
  }

  const srcSet = responsiveSources(src, thumbnail);
  const onError = () => { setFailedSrc(src); };

  return (
    <span className={`relative block overflow-hidden ${className ?? ''}`}>
      {srcSet || src.startsWith('/avatars/') ? (
        // eslint-disable-next-line @next/next/no-img-element -- 使用已生成的尺寸，避免对 WebP 再次转码。
        <img
          sizes={srcSet ? sizes : undefined}
          srcSet={srcSet}
          src={src}
          alt={alt ?? ''}
          className="absolute inset-0 h-full w-full object-cover"
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          draggable={false}
          onError={onError}
        />
      ) : (
        <Image
          src={src}
          alt={alt ?? ''}
          fill
          sizes={sizes}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          unoptimized={/^https?:\/\//i.test(src)}
          draggable={false}
          className="object-cover"
          onError={onError}
        />
      )}
    </span>
  );
}
