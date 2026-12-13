'use client';

import { motion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useRef } from 'react';

import { MotionLink, SafeImg } from '@/components/common';
import { springBtn } from '@/lib/motion';

import styles from './CoverContent.module.css';

const destinations = [
  { href: '/home', label: '进入主页' },
  { href: '/blog', label: '阅读博客' },
  { href: '/plan', label: '查看规划' },
];

const linkProps = {
  className: 'group inline-flex rounded-md',
  whileHover: 'hover',
  whileTap: 'tap',
};

const btnCover =
  'pointer-events-none inline-flex items-center gap-1.5 rounded-md border-[1.5px] border-accent/50 bg-transparent px-[1.125rem] py-2.5 font-[inherit] text-sm font-semibold text-white/80 backdrop-blur-sm transition-[border-color,color,background,box-shadow] duration-[250ms] group-hover:border-accent group-hover:bg-accent group-hover:text-[var(--color-on-accent)] group-hover:shadow-lg group-hover:shadow-accent/30';

// 点击区域留在原位，只有内部的视觉层响应悬停与按压。
function ButtonFace({ children }: { children: ReactNode }) {
  return (
    <motion.span
      className={btnCover}
      variants={{ hover: { scale: 1.04, y: -2 }, tap: { scale: 0.94 } }}
      transition={springBtn}
    >
      {children}
    </motion.span>
  );
}

function CoverLinks() {
  const router = useRouter();
  const timer = useRef<number | undefined>(undefined);

  function cancelHover() {
    window.clearTimeout(timer.current);
  }
  useEffect(() => cancelHover, []);

  function prepare(href: string) {
    cancelHover();
    if (!navigator.onLine || document.hidden) return;
    const video = document.querySelector('video');
    // 自动播放受限时仍可直接点击导航，不为预取争抢视频首帧带宽。
    if (video && (video.paused || video.currentTime === 0 || video.readyState < 3)) return;
    router.prefetch(href);
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {destinations.map(({ href, label }) => (
        <MotionLink
          key={href}
          {...linkProps}
          href={href}
          prefetch={false}
          onMouseEnter={() => {
            cancelHover();
            timer.current = window.setTimeout(() => { prepare(href); }, 100);
          }}
          onMouseLeave={cancelHover}
          onTouchStart={() => { prepare(href); }}
          onFocus={(event) => {
            if (event.currentTarget.matches(':focus-visible')) prepare(href);
          }}
          onClick={cancelHover}
        >
          <ButtonFace>{label}</ButtonFace>
        </MotionLink>
      ))}
      <motion.a {...linkProps} href="https://github.com/luo6667" target="_blank" rel="noreferrer">
        <ButtonFace><i className="iconfont icon-GitHub" /> GitHub</ButtonFace>
      </motion.a>
    </div>
  );
}

/**
 * 封面页内容（client 子组件）
 *
 * 头像 + 欢迎语 + 导航按钮的入场/呼吸动画。静态壁纸与遮罩由
 * 父级渲染。首屏优先加载壁纸视频，导航链接按意图预取。
 */
export default function CoverContent() {
  return (
    <div className={`relative z-[1] flex flex-col items-center text-center ${styles.content ?? ''}`}>
      {/* 头像 + 呼吸光环 */}
      <div className={`relative mb-8 ${styles.avatar ?? ''}`}>
        <motion.div
          className="absolute -inset-4 rounded-full bg-white/20 blur-2xl"
          animate={{ scale: [1, 1.2, 1], opacity: [0.25, 0.55, 0.25] }}
          transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute -inset-8 rounded-full border border-white/15"
          animate={{ scale: [1, 1.08, 1], opacity: [0.3, 0.7, 0.3] }}
          transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
        />
        <SafeImg
          src="/avatars/320.webp"
          alt="Fantasy"
          priority
          sizes="160px"
          className="h-40 w-40 rounded-full border-[3px] border-white/30 shadow-2xl shadow-black/30"
        />
      </div>

      {/* 欢迎来到 */}
      <p
        className="mb-2 text-sm font-medium uppercase tracking-[0.1em] text-white/70"
      >
        欢迎来到
      </p>

      {/* 主标题 */}
      <h1
        className="mb-3 text-[clamp(2.25rem,5vw,3.5rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-white"
      >
        Fantasy 的个人博客
      </h1>

      {/* 副标题 */}
      <p
        className="mb-10 max-w-md text-base leading-[1.65] text-white/60"
      >
        全栈工程师，专注于 Web 开发与 AI 应用
      </p>

      <CoverLinks />
    </div>
  );
}
