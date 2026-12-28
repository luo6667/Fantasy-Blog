import SafeImg from '@/components/common/SafeImg'

import styles from './CoverContent.module.css'
import CoverLinks from './CoverLinks'

export default function CoverContent() {
  return (
    <div className={`relative z-[1] flex flex-col items-center text-center ${styles.content ?? ''}`}>
      <div className={`relative mb-8 ${styles.avatar ?? ''}`}>
        <div className={`absolute -inset-4 rounded-full bg-white/20 blur-2xl ${styles.glow ?? ''}`} />
        <div className={`absolute -inset-8 rounded-full border border-white/15 ${styles.ring ?? ''}`} />
        <SafeImg
          src="/avatars/320.webp"
          alt="Fantasy"
          priority
          sizes="160px"
          className="h-40 w-40 rounded-full border-[3px] border-white/30 shadow-2xl shadow-black/30"
        />
      </div>
      <p className="mb-2 text-sm font-medium uppercase tracking-[0.1em] text-white/70">欢迎来到</p>
      <h1 className="mb-3 text-[clamp(2.25rem,5vw,3.5rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
        Fantasy&apos;s Blog
      </h1>
      <p className="mb-10 max-w-md text-base leading-[1.65] text-white/60">全栈开发实践者，AI Agent探索者</p>
      <CoverLinks />
    </div>
  )
}
