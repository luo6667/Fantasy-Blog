'use client';

import { motion } from 'motion/react';

import { MotionLink, SafeImg } from '@/components/common';
import { springBtn } from '@/lib/motion';

import styles from './CoverContent.module.css';

const btnCover =
  'inline-flex items-center gap-1.5 rounded-md border-[1.5px] border-accent/50 bg-transparent px-[1.125rem] py-2.5 font-[inherit] text-sm font-semibold text-white/80 backdrop-blur-sm transition-[border-color,color,background,box-shadow] duration-[250ms] hover:border-accent hover:bg-accent hover:text-[var(--color-on-accent)] hover:shadow-lg hover:shadow-accent/30';

/**
 * 封面页内容（client 子组件）
 *
 * 头像 + 欢迎语 + 导航按钮的入场/呼吸动画。静态壁纸与遮罩由
 * 父级渲染。首屏优先加载壁纸视频，导航链接按点击加载。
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

      {/* 按钮组 */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <MotionLink
          href="/home"
          prefetch={false}
          className={btnCover}
          whileHover={{ scale: 1.04, y: -2 }}
          whileTap={{ scale: 0.94 }}
          transition={springBtn}
        >
          进入主页
        </MotionLink>
        <MotionLink
          href="/blog"
          prefetch={false}
          className={btnCover}
          whileHover={{ scale: 1.04, y: -2 }}
          whileTap={{ scale: 0.94 }}
          transition={springBtn}
        >
          阅读博客
        </MotionLink>
        <MotionLink
          href="/plan"
          prefetch={false}
          className={btnCover}
          whileHover={{ scale: 1.04, y: -2 }}
          whileTap={{ scale: 0.94 }}
          transition={springBtn}
        >
          查看规划
        </MotionLink>
        <motion.a
          href="https://github.com/luo6667"
          target="_blank"
          rel="noreferrer"
          className={btnCover}
          whileHover={{ scale: 1.04, y: -2 }}
          whileTap={{ scale: 0.94 }}
          transition={springBtn}
        >
          <i className="iconfont icon-GitHub" /> GitHub
        </motion.a>
      </div>
    </div>
  );
}
