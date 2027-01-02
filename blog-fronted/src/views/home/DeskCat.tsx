'use client'

import Image from 'next/image'
import { useState } from 'react'

import { useVisibleMotion } from '@/hooks/useVisibleMotion'

import styles from './DeskCat.module.css'

export default function DeskCat() {
  const [scene, visible] = useVisibleMotion<HTMLElement>(1800)
  const [failed, setFailed] = useState(false)
  const [posterLoaded, setPosterLoaded] = useState(false)
  const animated = posterLoaded && visible && !failed
  return (
    <figure ref={scene} className={styles.scene} data-coding-cat="true">
      <figcaption className={styles.caption}>
        coding
        <span className={styles.captionRays} aria-hidden="true" />
      </figcaption>
      <Image
        src={animated ? '/images/desk-cat/coding-transparent.webp' : '/images/desk-cat/coding-transparent-poster.webp'}
        width={320}
        height={320}
        unoptimized
        loading={animated ? 'lazy' : 'eager'}
        fetchPriority={animated ? 'low' : 'high'}
        decoding="async"
        onLoad={() => { if (!animated) setPosterLoaded(true) }}
        onError={() => { if (animated) setFailed(true) }}
        className={styles.image}
        alt="戴耳机的卡通角色坐在电脑前写代码"
      />
    </figure>
  )
}
