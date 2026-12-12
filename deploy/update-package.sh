#!/usr/bin/env bash
# Run from an extracted update package. Run the embedded versioned migrations before swapping binaries.
set -Eeuo pipefail
umask 077
ROOT='/www/wwwroot/personal-blog'
PACKAGE="$(cd "$(dirname "$0")" && pwd -P)"
cd "$PACKAGE"
sha256sum -c SHA256SUMS
test "$(uname -m)" = x86_64 || { echo 'Requires Linux x86_64'; exit 1; }
test -f standalone/server.js
test -d standalone/.next/static
test -f server-linux-amd64

SCRIPT="$(pm2 jlist | node -e '
let s=""; process.stdin.on("data",d=>s+=d);
process.stdin.on("end",()=>{
 const apps=JSON.parse(s).filter(a=>a.name==="blog-web");
 if(apps.length!==1) process.exit(1);
 console.log(apps[0].pm2_env.pm_exec_path);
});')"
SCRIPT="$(readlink -f "$SCRIPT")"
case "$SCRIPT" in
 "$ROOT"/releases/*/blog-fronted/.next/standalone/server.js) ;;
 *) echo "Unexpected PM2 path: $SCRIPT"; exit 1 ;;
esac
TARGET="$(dirname "$SCRIPT")"
BACKEND_EXEC="$(systemctl show blog-server -p ExecStart --value | sed -n 's/.*path=\([^ ;]*\).*/\1/p')"
test -n "$BACKEND_EXEC"
BACKEND="$(readlink -f "$BACKEND_EXEC")"
case "$BACKEND" in
 "$ROOT"/releases/*/blog-server/bin/server) ;;
 *) echo "Unexpected backend path: $BACKEND"; exit 1 ;;
esac
test -f "$BACKEND"
test -f "$SCRIPT"
curl -fsS --max-time 10 http://127.0.0.1:4000/api/health >/dev/null
curl -fsS --max-time 30 http://127.0.0.1:3000/home >/dev/null
echo "Frontend: $TARGET"
echo "Backend: $BACKEND"
echo "current: $(readlink -f "$ROOT/current")"

BACKUP="$(mktemp -d "$ROOT/shared/update-backup-XXXXXX")"
cp -p "$BACKEND" "$BACKUP/server"
pm2 jlist > "$BACKUP/pm2-before.json"
# Preserve environment files used by the active frontend, including symlink targets.
for NAME in .env .env.local .env.production .env.production.local; do
 if [ -f "$TARGET/$NAME" ]; then cp -L "$TARGET/$NAME" "standalone/$NAME"; fi
done
if [ -f "$ROOT/shared/frontend.env.local" ]; then
 ln -sfn "$ROOT/shared/frontend.env.local" standalone/.env.local
fi

test -r "$ROOT/shared/backend.env"
chmod +x server-linux-amd64
ENV_FILE="$ROOT/shared/backend.env" ./server-linux-amd64 migrate

FRONT_MOVED=0
rollback() {
 trap - ERR INT TERM
 set +e
 echo "Deployment failed; restoring files from $BACKUP"
 if [ "$FRONT_MOVED" = 1 ]; then
  if [ -d "$TARGET" ]; then mv "$TARGET" "$BACKUP/failed-standalone"; fi
  mv "$BACKUP/standalone" "$TARGET"
 fi
 cp -p "$BACKUP/server" "$BACKEND.rollback"
 mv -f "$BACKEND.rollback" "$BACKEND"
 systemctl restart blog-server
 pm2 restart blog-web
 echo "Rollback requested. Backup retained: $BACKUP"
 echo 'Check: systemctl status blog-server; pm2 logs blog-web --lines 30 --nostream'
 exit 1
}
trap rollback ERR INT TERM

# Install beside the original executable, then rename; never overwrite a running inode.
cp server-linux-amd64 "$BACKEND.new"
chmod --reference="$BACKEND" "$BACKEND.new"
chown --reference="$BACKEND" "$BACKEND.new"
mv -f "$BACKEND.new" "$BACKEND"
systemctl restart blog-server
BACKEND_OK=0
for i in $(seq 1 40); do
 if curl -fsS --max-time 5 http://127.0.0.1:4000/api/site-content/homeFeaturedArticles > "$BACKUP/featured.json" 2>/dev/null &&
    node -e 'const x=require(process.argv[1]);process.exit(x.code===0 && Array.isArray(x.data.value)?0:1)' "$BACKUP/featured.json"; then
  BACKEND_OK=1; break
 fi
 sleep 1
done
test "$BACKEND_OK" = 1

mv "$TARGET" "$BACKUP/standalone"
FRONT_MOVED=1
mv standalone "$TARGET"
pm2 restart blog-web
WEB_OK=0
for i in $(seq 1 30); do
 if curl -fsS --max-time 15 http://127.0.0.1:3000/home > "$BACKUP/home.html" 2>/dev/null &&
    grep -q '粤ICP备2026196743号' "$BACKUP/home.html" &&
    grep -q 'data-coding-cat' "$BACKUP/home.html"; then
  WEB_OK=1; break
 fi
 sleep 1
done
test "$WEB_OK" = 1
curl -fsS --max-time 30 http://127.0.0.1:3000/blog >/dev/null
curl -fsS --max-time 30 http://127.0.0.1:3000/plan >/dev/null
curl -fsS --max-time 30 http://127.0.0.1:3000/sitemap.xml > "$BACKUP/sitemap.xml"
grep -q '<urlset' "$BACKUP/sitemap.xml"
test "$(curl -fsS --max-time 10 http://127.0.0.1:3000/d74fbe84b398a07ff9b94057ec3bf1fb.txt)" = '40c42b2506c9a321a6c50e8a35a3f52966ee4a72'
curl -fsS --max-time 15 http://127.0.0.1:3000/ > "$BACKUP/cover.html"
grep -q "Fantasy 的个人博客" "$BACKUP/cover.html"
grep -q "首页 · Fantasy" "$BACKUP/home.html"
curl -fsS -o /dev/null --max-time 10 http://127.0.0.1:3000/images/desk-cat/coding.webp
test "$(curl -fsS -o /dev/null -w "%{http_code}" --range 0-63 --max-time 10 http://127.0.0.1:3000/media/cover-wallpaper.mp4)" = 206
trap - ERR INT TERM
pm2 save
echo '部署成功：前后端、首页精选接口、站点地图、备案号和微信认证均已检查。'
echo "旧版备份：$BACKUP"
echo '保留备份；本次没有切换 current，也没有覆盖 shared 环境变量或上传目录。'
