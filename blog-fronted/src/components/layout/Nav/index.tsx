import Image from 'next/image'
import Link from 'next/link'

import FantasyWordmark from '@/components/common/FantasyWordmark'

import { AdminLink, NavControls } from './NavControls'

export default function Nav() {
  return (
    <header className="sticky top-0 z-[900] border-b border-[var(--color-border)] bg-[var(--color-bg)] transition-[background] duration-300">
      <div className="mx-auto flex h-16 w-full max-w-[1040px] items-center gap-3 px-6 md:gap-6">
        <div className="flex shrink-0 items-center gap-2">
          <AdminLink>
            <Image src="/avatars/64.webp" alt="" width={32} height={32} unoptimized loading="eager" className="h-8 w-8 rounded-full" />
          </AdminLink>
          <Link href="/home" className="whitespace-nowrap text-lg font-bold tracking-[-0.02em] text-accent">
            <FantasyWordmark />
          </Link>
        </div>
        <NavControls />
      </div>
    </header>
  )
}
