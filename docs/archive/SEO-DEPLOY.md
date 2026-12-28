# Fantasy 博客 SEO 发布与回滚

适用于现有宝塔站点 `fantasynote.cloud`、Linux x86_64、MySQL 8、Node.js 22、PM2 单实例 `blog-web` 与 systemd 服务 `blog-server`。应用根目录为 `/www/wwwroot/personal-blog`。在原来管理 PM2 的账户下操作，需有权重启 systemd 服务。先确认 `pm2 list`、`systemctl status blog-server` 和两个本地端口都正常。

## 1. 发布前

- 在宝塔数据库页为当前业务库创建并下载备份，记录备份时间。另存站点 Nginx 配置和 shared 下的两份环境配置，避免向外发送密钥。
- 确认 `shared/backend.env` 指向正确业务库，已完成原项目 0000 至 0005 迁移。执行 `SELECT version FROM schema_migrations ORDER BY version;` 检查。若缺少旧版本，先按项目原有迁移流程核对，尤其是标签迁移审批。
- 本次新增 0006，建立 search_progress 与 search_jobs 两张表。发布脚本会调用版本化迁移器执行所有待处理迁移。确认账号拥有建表权限。首次部署先保留两项推送凭据为空，验证公开页面后再启用。
- 检查 DNS 和证书同时覆盖主域名与 www。记录当前公开文章数量、旧链接、站点地图和搜索平台可用数据。

## 2. 上传与安装

在项目根目录用 PowerShell 替换服务器地址、SSH 端口和登录账户。示例使用 22 端口。先在服务器生成专用临时目录，记下返回的绝对路径。

```powershell
$server = 'root@你的服务器地址'
$port = 22
$stage = (ssh -p $port $server 'umask 077; mktemp -d /tmp/fantasy-seo.XXXXXXXX').Trim()
if ($LASTEXITCODE -ne 0 -or $stage -notmatch '^/tmp/fantasy-seo\.[A-Za-z0-9]{8}$') { throw '请检查 SSH 和临时目录' }
$pkg = 'release-artifacts/blog-seo-20261212-linux-amd64.tgz'
Get-FileHash -Algorithm SHA256 -LiteralPath $pkg
scp -P $port $pkg "${server}:$stage/blog.tgz"
ssh -p $port $server "cd '$stage' && sha256sum blog.tgz"
Write-Output $stage
```

核对两端 SHA256 后，在同一 PowerShell 窗口执行以下命令。脚本检查包内文件、PM2 和 systemd 路径，备份现有二进制和前端，保留环境文件、数据库内容和上传目录。它会重启服务，适合低访问量时段。若临时目录禁止执行程序，请改用有执行权限的私有发布目录。

```powershell
ssh -p $port $server "cd '$stage' && tar -xzf blog.tgz && bash update.sh"
```

保留输出中的备份目录名称。发布脚本不会覆盖 Nginx。解压后的目录可能包含环境文件，保持仅管理员可读，确认上线后清理本次独立临时目录。

## 3. 宝塔站点配置

对照随包的 `nginx-blog.conf.example` 合并到已有站点。保留原证书、备案、验证文件和 ACME 续签配置。例子中的 upstream 置于 http 层，已有等效反代可沿用。HTTP 两域名和 HTTPS www 都直接 301 到 `https://fantasynote.cloud$request_uri`，主域名 HTTPS 不重定向。避免宝塔自带强制 HTTPS 在 www 先跳一次。合并媒体分段配置，避免其他静态文件规则截获 MP4、动态分享图和根目录验证文本。测试配置成功后再重载 Nginx。

```bash
nginx -t
curl -sSI 'http://www.fantasynote.cloud/blog?from=check'
curl -sSI 'https://www.fantasynote.cloud/blog?from=check'
curl -sSI 'http://fantasynote.cloud/blog?from=check'
curl -fsS https://fantasynote.cloud/robots.txt
curl -fsS https://fantasynote.cloud/sitemap.xml
curl -fsS --range 0-63 -D - -o /dev/null https://fantasynote.cloud/media/cover-wallpaper.mp4
curl -fsS -o /dev/null https://fantasynote.cloud/images/desk-cat/coding.webp
```

前三项预期各一次 301 且路径参数完整。视频应返回 206。用手机和桌面查看封面、首页、文章详情与列表。多于 10 篇时检查第二页链接。抽查真实文章标题、canonical、正文、分享图、404、微信验证与后台 noindex。检查日志有无异常。

### 站长平台文件验证

使用正式网址 `https://fantasynote.cloud/`。在[百度站点管理](https://ziyuan.baidu.com/site/index)选择文件验证，在 [Google Search Console](https://search.google.com/search-console/welcome)添加网址前缀资源并选择 HTML 文件验证。将账号生成的原始文件放在 `/www/wwwroot/personal-blog/shared/search-verification/`，保持文件名与内容不变，确保 Nginx 可读。仅将公开验证文件放在此目录。用主域名根路径直接访问每个文件，确认返回 200 且内容与原件一致，再在平台点击验证。认证完成后保留文件。

[Bing Webmaster Tools](https://www.bing.com/webmasters/) 可从已验证的 Google 账号导入站点，也可单独下载 `BingSiteAuth.xml` 放到上述目录并完成验证。IndexNow 的验证文本由应用提供，独立于 Bing 站长账号认证。宝塔修改强制 HTTPS 或重新生成站点配置后，复查 www 单跳与验证文件是否仍生效。

## 4. 启用推送

在服务器的 `shared/backend.env` 分别配置下列参数。空值跳过该平台。凭据只由 Go 服务读取。不要在本地测试、预发布或重复实例中填入正式值。

- `BAIDU_PUSH_TOKEN` 来自[百度搜索资源平台](https://ziyuan.baidu.com/)已验证的 HTTPS 主站普通收录 API。先确认平台给出的接口地址并在服务器用 `curl -sS -o /dev/null -w '%{http_code}\n' https://data.zz.baidu.com/urls` 检查 TLS，无令牌访问可返回 4xx。若证书域名不匹配，保留空令牌，切勿跳过校验或改用明文传送令牌。按[百度反馈字段](https://ziyuan.baidu.com/college/videoinfo?id=267&page=2)核对成功条数和剩余配额。
- `INDEXNOW_KEY` 可在服务器用 `openssl rand -hex 16` 生成，使用 8 至 128 位字母、数字或短横线。按 [IndexNow 协议](https://www.indexnow.org/documentation)公开 `https://fantasynote.cloud/<键值>.txt`，返回内容就是该键值，不能复用其他私密口令。Next 将验证请求转发给 Go，现有静态验证文件优先。
- 保持已有 `NEXT_REVALIDATE_URL` 与前后端一致的 `REVALIDATE_SECRET`。本地 Go API 默认监听 4000 端口，生产反代使用 127.0.0.1。
- 保存后执行 `systemctl restart blog-server`，立即检查密钥 URL。每个平台在首次开启时会自动扫描并补交全部现存公开文章。每批扫描 50 条，每平台每 5 秒最多投递一条。新建和修改通知两个平台，删除仅通知 IndexNow。发生网络错误或限流时有限重试，百度日限额用尽后等到北京时间次日 00:05 之后再试。停用期间不记录该平台的新事件，重新启用不会重复全量扫描。

查看 `journalctl -u blog-server -n 100 --no-pager`，数据库可检查下列汇总。accepted 表示接口接收，实际收录情况以各搜索平台为准。

```sql
SELECT platform,completed,last_id,FROM_UNIXTIME(resume_at) FROM search_progress;
SELECT platform,status,result,COUNT(*) FROM search_jobs GROUP BY platform,status,result;
```

修复凭据或 URL 后，按需仅重试对应平台的失败记录。示例为百度。

```sql
UPDATE search_jobs SET status='pending',attempts=0,next_at=0
WHERE platform='baidu' AND status='failed';
```

在 [Bing Webmaster Tools](https://www.bing.com/webmasters/) 和 [Google Search Console](https://search.google.com/search-console/) 验证站点并提交站点地图。建议第 7 天复查抓取问题，第 28 天比较品牌词和技术问题词的收录、展现、点击率与平均排名。上线前后的统计窗口保持一致。

## 5. 回滚

安装脚本切换服务后若健康检查失败，会尝试恢复旧版。若上线后需手动回滚，先停用推送并恢复宝塔配置，执行 `nginx -t` 后重载。以下命令在服务器执行，使用安装输出中的真实路径。确认路径与运行服务一致，并在同一文件系统内操作。

```bash
set -eu
BACKUP='/www/wwwroot/personal-blog/shared/替换成备份目录名'
TARGET='替换成安装输出的 Frontend 目录'
BACKEND='替换成安装输出的 Backend 文件'
test -f "$BACKUP/server" && test -f "$BACKUP/standalone/server.js" || exit 1
test -f "$BACKEND" && test -f "$TARGET/server.js" || exit 1
test ! -e "$BACKUP/replaced-standalone" || exit 1
cp -p "$BACKUP/server" "$BACKEND.rollback"
mv -f "$BACKEND.rollback" "$BACKEND"
mv "$TARGET" "$BACKUP/replaced-standalone"
mv "$BACKUP/standalone" "$TARGET"
systemctl restart blog-server
pm2 restart blog-web
curl --retry 8 --retry-connrefused -fsS http://127.0.0.1:4000/api/health
curl --retry 8 --retry-connrefused -fsS -o /dev/null http://127.0.0.1:3000/home
```

保留新增表及迁移记录，旧程序不会读取它们。不要用旧数据库备份覆盖上线后的新文章。回滚期间发布的变更需另行核对。
