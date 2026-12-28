import Link from 'next/link'

import FantasyWordmark from '@/components/common/FantasyWordmark'
import SiteIcon from '@/components/common/SiteIcon'
import VisibleMotionImage from '@/components/common/VisibleMotionImage'
import { NAV_TABS } from '@/constants'

const NAV_ICONS = [
  'wangzhi',
  'book',
  'banshou',
  'geren',
] as const
const headingClass = 'text-[0.9rem] leading-tight font-bold tracking-[0.1em] uppercase'
const linkClass =
  'inline-flex w-fit max-w-full items-center gap-2 transition-colors hover:text-accent'
const linkListClass = 'mt-3 flex flex-col gap-2'

export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="site-footer paper-handwriting border-t border-[var(--color-border)] bg-[#fbf6f1] px-6 pt-10 pb-5 text-[var(--color-text)] md:pt-14 dark:bg-bg-alt">
      <div className="mx-auto grid max-w-page gap-6 text-sm sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,1fr)]">
        <section>
          <h2 className="text-2xl leading-tight"><FantasyWordmark lazy /></h2>
          <p className="mt-3 leading-relaxed">
            Actions speak
            <br />
            louder than words
          </p>
        </section>

        <section>
          <h2 className={headingClass}>Navigate / 浏览</h2>
          <nav className={linkListClass} aria-label="页脚导航">
            {NAV_TABS.map((tab, index) => (
              <Link key={tab.to} href={tab.to} className={linkClass}>
                <SiteIcon name={NAV_ICONS[index] ?? 'wangzhi'} className="shrink-0" />
                {tab.label}
              </Link>
            ))}
          </nav>
        </section>

        <section>
          <h2 className={headingClass}>Contact / 联系方式</h2>
          <div className={linkListClass}>
            <a href="mailto:ljw15875758942@163.com" className={linkClass}>
              <svg
                viewBox="0 0 24 24"
                className="size-[1em] shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="5.5" width="18" height="13" rx="2.6" />
                <path d="m3.7 7.4 7.2 4.9a2 2 0 0 0 2.2 0l7.2-4.9" />
              </svg>
              <span className="wrap-anywhere text-[0.9em]">ljw15875758942@163.com</span>
            </a>
            <a
              href="https://github.com/luo6667"
              target="_blank"
              rel="noreferrer"
              className={`${linkClass} text-[#1835ed] dark:text-accent`}
            >
              <SiteIcon name="GitHub" className="shrink-0 text-[1em]!" />
              <span>
                GitHub <span aria-hidden="true">↗</span>
              </span>
            </a>
          </div>
        </section>

        <div>
          <VisibleMotionImage
            poster="/images/desk-cat/tea-loop-poster.webp"
            animation="/images/desk-cat/tea-loop-transparent.webp"
            alt=""
            width={192}
            height={181}
            className="h-auto w-full max-w-28"
          />
        </div>
      </div>

      <div className="mx-auto mt-8 max-w-page border-t border-[var(--color-border)] pt-3 text-center text-xs leading-snug">
        <p>© {year} Fantasy. All rights reserved.</p>
        <a
          href="https://beian.miit.gov.cn/"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-[0.4em] inline-block transition-colors hover:text-accent"
        >
          粤ICP备2026196743号
        </a>
      </div>
    </footer>
  )
}
