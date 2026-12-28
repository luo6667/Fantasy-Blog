import Link from 'next/link'

import PaperTitleArt from '@/components/common/PaperTitleArt'

import DeskCat from './DeskCat'
import styles from './Home.module.css'

function ArrowIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 8h10M9 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function BookIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 3.5h5.5A2 2 0 0 1 11.5 5.5v11H6a2 2 0 0 0-2 2v-15Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M16 3.5h-4.5v13H14a2 2 0 0 0 2-2v-11Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M6.5 7h2M6.5 10h2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

function PersonIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      width="17"
      height="17"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="10" cy="6.6" r="3.1" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M4.2 17c.4-3.1 2.9-5 5.8-5s5.4 1.9 5.8 5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

/**
 * 首页 Hero：创作宣言 + 敲代码的 CC 猫循环动图
 *
 * - 首屏文字不依赖动画即可读；减少动态偏好时直接静态呈现；
 * - 右侧为循环 WebP；减少动态或页面不可见时显示静态图。
 */
export default function Hero() {
  return (
    <section className="paper-hero border-b border-[var(--home-border)]" aria-labelledby="home-title">
      <div
        className={`${styles.container ?? ''} grid items-center gap-2 pt-9 pb-7 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] md:gap-8 md:pt-12 md:pb-10 lg:pt-14 lg:pb-12`}
      >
        <div>
          <h1
            id="home-title"
            className={`paper-hero-title paper-art-heading ${styles.heroTitle ?? ''}`}
          >
            <span className="paper-title-label">A Humble Full-Stack Developer</span>
            <PaperTitleArt name="home" />
          </h1>

          <p
            className={`mt-5 md:mt-7 ${styles.motto ?? ''}`}
          >
            <span className="paper-handwriting text-xl">Actions speak louder than words</span>
          </p>

          <div
            className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-2 md:mt-6"
          >
            <Link
              href="/blog"
              className="group inline-flex motion-safe:transition-transform motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.985] items-center gap-1.5 text-[0.95rem] font-semibold text-[var(--color-text)]"
            >
              <BookIcon className="size-4 shrink-0 text-accent" />
              <span>阅读文章</span>
              <ArrowIcon className="size-3.5 shrink-0 text-text-muted transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:text-accent" />
            </Link>
            <Link
              href="/about"
              className="group inline-flex motion-safe:transition-transform motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.985] items-center gap-1.5 text-[0.95rem] font-semibold text-text-muted transition-colors duration-300 hover:text-[var(--color-text)]"
            >
              <PersonIcon className="shrink-0" />
              <span>关于作者</span>
              <ArrowIcon className="size-3.5 shrink-0 opacity-70 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:text-accent group-hover:opacity-100" />
            </Link>
          </div>
        </div>

        <DeskCat />
      </div>
    </section>
  )
}
