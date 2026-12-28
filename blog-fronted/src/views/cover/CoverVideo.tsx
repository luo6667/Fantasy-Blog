'use client';

import { useEffect, useRef } from 'react';

export default function CoverVideo() {
  const version = process.env.VIDEO_VERSION ?? 'local';
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let retried = false;
    let timer: number | undefined;
    let lastTime = video.currentTime;

    function clearRetry() {
      window.clearTimeout(timer);
      timer = undefined;
    }

    function timeUpdated() {
      if (!video || video.paused || reduced.matches || video.currentTime === lastTime) return;
      lastTime = video.currentTime;
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
      clearRetry();
      video.style.opacity = '1';
    }
    function hide() {
      if (video) video.style.opacity = '0';
    }
    function resume() {
      if (!video || document.hidden || reduced.matches || !video.paused) return;
      video.muted = true;
      void video.play().catch(() => {
        // 自动播放被限制时保留海报，等待用户交互。
      });
    }

    function scheduleRetry(delay = 10000) {
      if (!video || retried || document.hidden || !navigator.onLine || reduced.matches) return;
      if (timer !== undefined) {
        if (delay !== 0) return;
        clearRetry();
      }
      timer = window.setTimeout(() => {
        timer = undefined;
        if (document.hidden || !navigator.onLine || reduced.matches || !video) return;
        retried = true;
        lastTime = 0;
        hide();
        video.load();
        resume();
      }, delay);
    }

    function stalled() {
      scheduleRetry();
    }

    function failed() {
      scheduleRetry(0);
    }

    function syncPlayback() {
      if (!video) return;
      if (reduced.matches || document.hidden) {
        clearRetry();
        if (!reduced.matches) return;
        video.pause();
        hide();
      } else {
        if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) failed();
        else {
          resume();
          stalled();
        }
      }
    }
    reduced.addEventListener('change', syncPlayback);
    video.addEventListener('timeupdate', timeUpdated);
    video.addEventListener('waiting', stalled);
    video.addEventListener('stalled', stalled);
    video.addEventListener('emptied', hide);
    // source 逐个失败时浏览器会自动切换，最后一个也失败才重试一次。
    const lastSource = video.lastElementChild;
    lastSource?.addEventListener('error', failed);
    video.addEventListener('error', failed);
    document.addEventListener('click', resume);
    document.addEventListener('visibilitychange', syncPlayback);
    window.addEventListener('online', syncPlayback);
    window.addEventListener('pageshow', syncPlayback);
    syncPlayback();

    return () => {
      clearRetry();
      reduced.removeEventListener('change', syncPlayback);
      video.removeEventListener('timeupdate', timeUpdated);
      video.removeEventListener('waiting', stalled);
      video.removeEventListener('stalled', stalled);
      video.removeEventListener('emptied', hide);
      lastSource?.removeEventListener('error', failed);
      video.removeEventListener('error', failed);
      document.removeEventListener('click', resume);
      document.removeEventListener('visibilitychange', syncPlayback);
      window.removeEventListener('online', syncPlayback);
      window.removeEventListener('pageshow', syncPlayback);
    };
  }, []);

  return (
    <video
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-150 motion-reduce:hidden"
      preload="auto"
      autoPlay
      loop
      muted
      playsInline
    >
      <source media="(orientation: portrait)" src={`/media/cover-wallpaper-portrait.mp4?v=${version}`} type="video/mp4" />
      <source src={`/media/cover-wallpaper.mp4?v=${version}`} type="video/mp4" />
    </video>
  );
}
