import Image from 'next/image';

import CoverContent from './CoverContent';

/**
 * 封面页 — 网站入口（Server Component）
 *
 * 全屏动态壁纸 + 暗色遮罩走 SSR，动画内容（头像/欢迎语/按钮）由
 * CoverContent（client 子组件）渲染。独立于 Layout，无顶栏/底栏。
 */
export default function Cover() {
  return (
    <main className="relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-[#191613]">
      {/* 静态封面先显示，视频加载或播放失败时保留同一幅背景。 */}
      <Image
        src="/media/cover-wallpaper-poster.webp"
        alt=""
        fill
        priority
        unoptimized
        sizes="100vw"
        className="pointer-events-none object-cover"
      />
      <video
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        src="/media/cover-wallpaper.mp4"
        poster="/media/cover-wallpaper-poster.webp"
        autoPlay
        loop
        muted
        playsInline
      />

      {/* 暗色遮罩 — 保证文字可读 */}
      <div className="pointer-events-none absolute inset-0 bg-black/40" />

      <CoverContent />
    </main>
  );
}
