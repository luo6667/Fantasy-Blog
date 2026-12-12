'use client';

import { useEffect, useRef } from 'react';

export default function CoverVideo() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    // 浏览器直接解析 SSR 的 source 开始加载。这里仅处理被拦截或中断的播放。
    function resume() {
      if (!video || document.hidden || !video.paused) return;
      video.muted = true;
      void video.play().catch(() => {
        // 自动播放被限制时保留海报，等待用户交互。
      });
    }

    let retried = false;
    let timer: number | undefined;
    function recover() {
      if (!video) return;
      if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
        video.load();
      }
      resume();
    }
    function retry() {
      if (retried || !navigator.onLine) return;
      retried = true;
      timer = window.setTimeout(recover, 1000);
    }

    // source 逐个失败时浏览器会自动切换，最后一个也失败才重试一次。
    const lastSource = video.lastElementChild;
    lastSource?.addEventListener('error', retry);
    video.addEventListener('error', retry);
    document.addEventListener('click', resume);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', recover);
    window.addEventListener('pageshow', resume);
    if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) retry();
    else resume();

    return () => {
      window.clearTimeout(timer);
      lastSource?.removeEventListener('error', retry);
      video.removeEventListener('error', retry);
      document.removeEventListener('click', resume);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('online', recover);
      window.removeEventListener('pageshow', resume);
    };
  }, []);

  return (
    <video
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      poster="/media/cover-wallpaper-poster.webp"
      preload="auto"
      autoPlay
      loop
      muted
      playsInline
    >
      <source media="(orientation: portrait)" src="/media/cover-wallpaper-portrait.mp4" type="video/mp4" />
      <source src="/media/cover-wallpaper.mp4" type="video/mp4" />
    </video>
  );
}
