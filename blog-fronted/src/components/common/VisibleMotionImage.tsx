'use client'

import Image, { type ImageProps } from 'next/image'
import { useState } from 'react'

import { useVisibleMotion } from '@/hooks/useVisibleMotion'

type VisibleMotionImageProps = Pick<
  ImageProps,
  'alt' | 'className' | 'width' | 'height' | 'loading' | 'fetchPriority'
> & {
  poster: string
  animation: string
}

export default function VisibleMotionImage({
  poster,
  animation,
  alt,
  loading = 'lazy',
  ...imageProps
}: VisibleMotionImageProps) {
  const [imageRef, visible] = useVisibleMotion<HTMLImageElement>()
  const [failed, setFailed] = useState(false)
  const animated = visible && !failed

  return (
    <Image
      {...imageProps}
      ref={imageRef}
      src={animated ? animation : poster}
      alt={alt}
      unoptimized
      loading={loading}
      decoding="async"
      onError={() => {
        if (animated) setFailed(true)
      }}
    />
  )
}
