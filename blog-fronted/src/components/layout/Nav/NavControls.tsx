'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { type ReactNode, useEffect, useState } from 'react'

import { useNavigationTarget } from '@/app/(site)/NavigationFeedback'
import SiteIcon from '@/components/common/SiteIcon'
import { NAV_TABS } from '@/constants/nav'
import { useAuth } from '@/hooks/useAuth'
import { useTheme } from '@/hooks/useTheme'
import { restoreTheme } from '@/stores/themeStore'

const linkBase =
  'paper-handwriting cursor-pointer border-none bg-transparent px-3 py-1.5 text-[0.9375rem]/5 text-text-secondary hover:text-[var(--color-text)] motion-safe:transition-transform motion-safe:active:scale-95'
const activeLink = '!font-semibold !text-[color:var(--color-paper-olive)]'

export function AdminLink({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth()
  return (
    <Link
      href={isAdmin ? '/admin/articles' : '/admin/login'}
      aria-label={isAdmin ? '进入管理后台' : '管理员登录'}
      className="shrink-0 rounded-full motion-safe:transition-transform motion-safe:active:scale-95"
      prefetch={false}
    >
      {children}
    </Link>
  )
}

export function NavControls() {
  const current = usePathname()
  const target = useNavigationTarget()
  const pathname = target || current
  const { theme, toggleTheme } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    restoreTheme()
  }, [])

  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0)
  }, [current])

  function navLinks(mobile: boolean) {
    return NAV_TABS.map(({ to, label }) => {
      const active = pathname === to || (to === '/blog' && pathname.startsWith('/blog/'))
      return (
        <Link
          key={to}
          href={to}
          aria-current={active ? 'page' : undefined}
          className={`${linkBase} ${active ? activeLink : ''} ${mobile ? 'block py-2' : 'motion-safe:hover:-translate-y-0.5'}`}
          onClick={mobile ? () => { setMenuOpen(false) } : undefined}
        >
          {label}
        </Link>
      )
    })
  }

  return (
    <>
      <nav aria-label="主导航" className="ml-auto hidden gap-0.5 md:flex">{navLinks(false)}</nav>
      <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
        <button
          type="button"
          className="flex cursor-pointer items-center rounded-md p-1.5 text-lg text-text-muted hover:bg-bg-alt hover:text-[var(--color-text)] motion-safe:transition-transform motion-safe:hover:rotate-[20deg] motion-safe:active:scale-90"
          onClick={toggleTheme}
          aria-label="切换主题"
          aria-pressed={theme === 'dark'}
        >
          <SiteIcon name={theme === 'light' ? 'yueliang' : 'taiyang'} />
        </button>
      </div>
      {menuOpen && (
        <nav id="mobile-site-nav" aria-label="主导航" className="absolute inset-x-0 top-16 flex flex-col gap-1 border-b border-[var(--color-border)] bg-[var(--color-bg)] px-6 py-3 md:hidden">
          {navLinks(true)}
        </nav>
      )}
      <button
        type="button"
        className="flex cursor-pointer flex-col gap-1 p-1 md:hidden"
        onClick={() => { setMenuOpen(!menuOpen) }}
        aria-label="菜单"
        aria-expanded={menuOpen}
        aria-controls={menuOpen ? 'mobile-site-nav' : undefined}
      >
        <span className={`block h-0.5 w-5 rounded-[1px] bg-[var(--color-text)] motion-safe:transition-transform ${menuOpen ? 'translate-y-1.5 rotate-45' : ''}`} />
        <span className={`block h-0.5 w-5 rounded-[1px] bg-[var(--color-text)] motion-safe:transition-opacity ${menuOpen ? 'opacity-0' : ''}`} />
        <span className={`block h-0.5 w-5 rounded-[1px] bg-[var(--color-text)] motion-safe:transition-transform ${menuOpen ? '-translate-y-1.5 -rotate-45' : ''}`} />
      </button>
    </>
  )
}
