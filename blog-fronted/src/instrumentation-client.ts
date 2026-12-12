// 只在实际导航时计时，预取、后台请求和打开新标签页不会触发。
export function onRouterTransitionStart(href: string) {
  window.dispatchEvent(new CustomEvent('fantasy:navigate', { detail: href }));
}
