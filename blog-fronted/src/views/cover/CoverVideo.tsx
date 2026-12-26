'use client';

import { useEffect, useRef } from 'react';

export default function CoverVideo() {
  const version = process.env.VIDEO_VERSION ?? 'local';
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame: number | undefined;
    function hasPlaybackBuffer() {
      return !!video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
    }
    function reveal() {
      frame = undefined;
      if (video && !reduced.matches && !video.paused && hasPlaybackBuffer()) {
        video.style.opacity = '1';
      }
    }
    function playing() {
      if (!video || video.style.opacity === '1' || frame !== undefined || !hasPlaybackBuffer()) return;
      if (typeof video.requestVideoFrameCallback === 'function') {
        frame = video.requestVideoFrameCallback(reveal);
      } else {
        reveal();
      }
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

    let retried = false;
    let timer: number | undefined;
    function recover() {
      if (!video || reduced.matches) return;
      if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
        video.load();
      }
      resume();
    }
    function retry() {
      hide();
      if (retried || !navigator.onLine || reduced.matches) return;
      retried = true;
      timer = window.setTimeout(recover, 1000);
    }

    function syncPlayback() {
      if (!video) return;
      if (reduced.matches) {
        video.pause();
        hide();
      } else if (video.paused) {
        recover();
      } else {
        playing();
      }
    }
    reduced.addEventListener('change', syncPlayback);
    video.addEventListener('playing', playing);
    video.addEventListener('canplaythrough', playing);
    video.addEventListener('progress', playing);
    video.addEventListener('timeupdate', playing);
    video.addEventListener('emptied', hide);
    // source 逐个失败时浏览器会自动切换，最后一个也失败才重试一次。
    const lastSource = video.lastElementChild;
    lastSource?.addEventListener('error', retry);
    video.addEventListener('error', retry);
    document.addEventListener('click', resume);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', recover);
    window.addEventListener('pageshow', resume);
    if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) retry();
    else syncPlayback();

    return () => {
      window.clearTimeout(timer);
      if (frame !== undefined) video.cancelVideoFrameCallback(frame);
      reduced.removeEventListener('change', syncPlayback);
      video.removeEventListener('playing', playing);
      video.removeEventListener('canplaythrough', playing);
      video.removeEventListener('progress', playing);
      video.removeEventListener('timeupdate', playing);
      video.removeEventListener('emptied', hide);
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
