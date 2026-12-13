import CoverContent from './CoverContent';
import CoverVideo from './CoverVideo';

/**
 * 封面页 — 网站入口（Server Component）
 *
 * 全屏动态壁纸 + 暗色遮罩走 SSR，动画内容（头像/欢迎语/按钮）由
 * CoverContent（client 子组件）渲染。独立于 Layout，无顶栏/底栏。
 */
export default function Cover() {
  const version = process.env.POSTER_VERSION ?? 'local';
  return (
    <main className="relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-[#191613]">
      {/* 静态封面先显示，视频加载或播放失败时保留同一幅背景。 */}
      <picture>
        <source
          media="(orientation: portrait)"
          srcSet={`/media/cover-wallpaper-portrait-poster-small.webp?v=${version} 432w, /media/cover-wallpaper-portrait-poster.webp?v=${version} 720w`}
          sizes="100vw"
        />
        <img
          src={`/media/cover-wallpaper-poster.webp?v=${version}`}
          alt=""
          fetchPriority="high"
          loading="eager"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      </picture>
      <CoverVideo />

      {/* 暗色遮罩 — 保证文字可读 */}
      <div className="pointer-events-none absolute inset-0 bg-black/40" />

      <CoverContent />
    </main>
  );
}
