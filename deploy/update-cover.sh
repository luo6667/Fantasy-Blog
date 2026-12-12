#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
ROOT='/www/wwwroot/personal-blog'
PACKAGE="$(cd "$(dirname "$0")" && pwd -P)"
cd "$PACKAGE"
sha256sum -c SHA256SUMS > /dev/null
SCRIPT="$(pm2 jlist | node -e '
let s="";process.stdin.on("data",d=>s+=d);process.stdin.on("end",()=>{
 const a=JSON.parse(s).filter(a=>a.name==="blog-web");
 if(a.length!==1)process.exit(1);console.log(a[0].pm2_env.pm_exec_path);
});')"
SCRIPT="$(readlink -f "$SCRIPT")"
case "$SCRIPT" in
 "$ROOT"/releases/*/blog-fronted/.next/standalone/server.js) ;;
 *) echo "Unexpected frontend path: $SCRIPT"; exit 1 ;;
esac
TARGET="$(dirname "$SCRIPT")"
test -f "$TARGET/server.js"
test -f standalone/server.js
test -f standalone/public/media/cover-wallpaper.mp4
test -f standalone/public/media/cover-wallpaper-poster.webp
BACKUP="$(mktemp -d "$ROOT/shared/cover-backup-20261209-XXXXXX")"
for NAME in .env .env.local .env.production .env.production.local; do
 if [ -f "$TARGET/$NAME" ]; then cp -L "$TARGET/$NAME" "standalone/$NAME"; fi
done
if [ -f "$ROOT/shared/frontend.env.local" ]; then
 ln -sfn "$ROOT/shared/frontend.env.local" standalone/.env.local
fi
mv "$TARGET" "$BACKUP/standalone"
rollback() {
 trap - ERR INT TERM
 set +e
 if [ -d "$TARGET" ]; then mv "$TARGET" "$BACKUP/failed-standalone"; fi
 mv "$BACKUP/standalone" "$TARGET"
 pm2 restart blog-web
 echo "更新失败，已尝试回滚。备份：$BACKUP"
 exit 1
}
trap rollback ERR INT TERM
mv standalone "$TARGET"
pm2 restart blog-web
OK=0
for i in $(seq 1 30); do
 if curl -fsS --max-time 10 http://127.0.0.1:3000/ > "$BACKUP/cover.html" 2>/dev/null &&
    grep -q '/media/cover-wallpaper.mp4' "$BACKUP/cover.html" &&
    grep -q '/media/cover-wallpaper-poster.webp' "$BACKUP/cover.html"; then
  OK=1; break
 fi
 sleep 1
done
test "$OK" = 1
curl -fsS --max-time 20 http://127.0.0.1:3000/media/cover-wallpaper-poster.webp > /dev/null
curl -fsS --max-time 30 http://127.0.0.1:3000/media/cover-wallpaper.mp4 > /dev/null
curl -fsS --max-time 30 http://127.0.0.1:3000/home > /dev/null
trap - ERR INT TERM
pm2 save
echo '部署成功：背景视频已改为本站资源，静态封面可访问。'
echo "旧版备份：$BACKUP"
