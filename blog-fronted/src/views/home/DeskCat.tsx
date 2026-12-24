'use client'

import Image from 'next/image'
import { useState } from 'react'

import { useVisibleMotion } from '@/hooks/useVisibleMotion'

import styles from './DeskCat.module.css'

export default function DeskCat() {
  const [scene, visible] = useVisibleMotion<HTMLElement>()
  const [failed, setFailed] = useState(false)
  const animated = visible && !failed
  return (
    <figure ref={scene} className={styles.scene} data-coding-cat="true">
      <Image
        src={animated ? '/images/desk-cat/coding-transparent.webp' : '/images/desk-cat/coding-transparent-poster.webp'}
        width={320}
        height={320}
        unoptimized
        onError={() => { if (animated) setFailed(true) }}
        className={styles.image}
        alt="戴耳机的卡通角色坐在电脑前写代码"
      />
    </figure>
  )
}
