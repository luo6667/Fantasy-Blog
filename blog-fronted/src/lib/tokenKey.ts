export const TOKEN_KEY = 'blog_token'

/** 浏览器端 JWT 存取，公开页面检查登录态时无需加载 API 客户端。 */
export const tokenStore = {
  get: () => typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY),
  set: (token: string) => { localStorage.setItem(TOKEN_KEY, token) },
  clear: () => { localStorage.removeItem(TOKEN_KEY) },
}
