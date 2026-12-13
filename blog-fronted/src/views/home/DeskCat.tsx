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
        src={animated ? '/images/desk-cat/coding.webp' : '/images/desk-cat/coding-poster.webp'}
        width={400}
        height={400}
        unoptimized
        onError={() => { if (animated) setFailed(true) }}
        className={styles.image}
        alt="CC 猫在电脑前，一只手操作鼠标，另一只手敲键盘"
      />
      <figcaption className={styles.caption}>认真敲代码，努力工作中</figcaption>
    </figure>
  )
}
