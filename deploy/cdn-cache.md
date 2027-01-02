# CDN 缓存策略

沿用 `fantasynote.cloud` 作为公开地址和静态资源地址。启用同域 CDN 前，先把 [Nginx 示例](nginx-blog.conf.example)合并到宝塔现有配置。将 `proxy_cache_path` 放在 `http` 上下文，确保缓存目录所在父目录存在且 Nginx 可写，然后用 `nginx -t` 验证并平滑重载。

| 请求 | CDN 策略 |
|---|---|
| GET/HEAD `/_next/static/*` | 可缓存，遵从源站的 `immutable` 和 TTL |
| GET/HEAD `/uploads/*` | 可缓存，保留完整查询字符串，尤其是图片宽度 `w` |
| GET/HEAD `/media/*` 且带版本参数 `v` | 可缓存，保留完整查询字符串并确认视频 Range 请求可返回 206 |
| 其余请求 | 绕过边缘缓存，覆盖 HTML、RSC、`/api/*`、后台、登录和非 GET/HEAD |

规则限定站点域名。带 `Authorization` 的请求和非成功响应绕过缓存，关闭缓存所有页面以及覆盖源站 TTL 的规则。支持 Brotli 的 CDN 可按客户端能力压缩文本，源站保留 gzip。静态资源继续采用完整 URL 作为缓存键。

上线验收时，重复请求同一个哈希资源，核对 Nginx 的 `X-Asset-Cache` 和 CDN 各自的命中状态。分别请求两个上传宽度并核对图片尺寸。检查公开 HTML 和 RSC 仍分别返回正确内容，并验证发文后的 ISR 刷新。回退时禁用这组 CDN 规则，恢复站点 Nginx 配置并平滑重载。

[Next.js CDN 缓存说明](https://nextjs.org/docs/app/guides/cdn-caching) · [Cloudflare Cache Rules](https://developers.cloudflare.com/cache/how-to/cache-rules/)
