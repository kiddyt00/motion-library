#!/usr/bin/env bash
# 安装 motion-library skill 到本机 DSH
#
#   bash skill/install.sh           安装/更新
#   bash skill/install.sh --list    只看看会做什么
#
# 会把 docs/index.json 一并复制进 skill（约 500KB），
# 这样即使没 clone 仓库，pick.mjs 也能离线检索。
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
DEST="${DSH_SKILLS_DIR:-$HOME/.dsh/skills}/motion-library"
LIST=0; [ "${1:-}" = "--list" ] && LIST=1

echo "源  ：$HERE"
echo "目标：$DEST"
echo

if [ "$LIST" = "1" ]; then
  echo "  会把 skill/ 复制到 $DEST"
  echo "  会复制 $REPO/docs/index.json → $DEST/data/index.json"
  exit 0
fi

rm -rf "$DEST"
mkdir -p "$DEST"
cp -r "$HERE/." "$DEST/"
rm -rf "$DEST/data"

if [ -f "$REPO/docs/index.json" ]; then
  mkdir -p "$DEST/data"
  cp "$REPO/docs/index.json" "$DEST/data/index.json"
  echo "  ✓ 数据已内置（离线可检索）"
else
  echo "  ⚠️ 仓库里没有 docs/index.json，pick.mjs 将回退到线上数据"
fi

echo "  ✓ skill 已装到 $DEST"
echo
echo "重启 DSH 会话后生效。自检："
node "$DEST/scripts/pick.mjs" "数字滚动" --limit 1 2>&1 | head -4
