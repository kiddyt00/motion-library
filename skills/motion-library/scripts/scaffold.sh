#!/usr/bin/env bash
# scaffold.sh — 建一个能跑的最小 Remotion 工程，并把 @ml 动效接进去
#
#   bash scaffold.sh <目录> [--install slug1,slug2] [--fps 30]
#
# 它替你解决的四个接线坑：
#   1. react / react-dom 版本对齐（不同版本 → npm ERESOLVE，这是最常见的一次失败）
#   2. tsconfig paths 别名 + remotion.config.ts 里再配一次（Remotion 打包器不读 tsconfig）
#   3. components.json 预置 @ml registry，装组件不用手写配置
#   4. 装完自动生成 Root.tsx 的 <Composition>（含正确的 durationInFrames 与 fps 换算）
set -euo pipefail

SKILL="$(cd "$(dirname "$0")/.." && pwd)"
DEST=""; INSTALL=""; FPS=30

DEST=${1:?用法: scaffold.sh <目录> [--install slug1,slug2] [--fps 30]}
shift || true
while [ $# -gt 0 ]; do
  case "$1" in
    --install) INSTALL=${2:?--install 需要 slug 列表}; shift 2 ;;
    --install=*) INSTALL=${1#--install=}; shift ;;
    --fps) FPS=${2:?--fps 需要数字}; shift 2 ;;
    *) echo "✗ 未知参数 $1"; exit 1 ;;
  esac
done

[ -e "$DEST/package.json" ] && { echo "✗ $DEST 已有 package.json，不覆盖"; exit 1; }
mkdir -p "$DEST/src"

echo "==> 1/5 写工程骨架（react/react-dom 同版本，避免 ERESOLVE）"
cat > "$DEST/package.json" <<'JSON'
{
  "name": "motion-video",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "studio": "remotion studio src/index.ts",
    "render": "remotion render src/index.ts",
    "still": "remotion still src/index.ts"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "remotion": "^4.0.549",
    "@remotion/cli": "^4.0.549"
  },
  "devDependencies": {
    "@types/react": "^18.3.3",
    "typescript": "^5.5.4"
  }
}
JSON

cat > "$DEST/components.json" <<JSON
{
  "\$schema": "https://ui.shadcn.com/schema.json",
  "style": "default",
  "rsc": false,
  "tsx": true,
  "tailwind": { "config": "", "css": "", "baseColor": "neutral", "cssVariables": false },
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" },
  "registries": { "@ml": "https://remotion.shadouyou.cloud/r/{name}.json" }
}
JSON

cat > "$DEST/tsconfig.json" <<'JSON'
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "strict": false,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "noEmit": true,
    "baseUrl": ".",
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["src"]
}
JSON

# Remotion 的打包器**不读** tsconfig 的 paths，必须在这里再配一次
cat > "$DEST/remotion.config.ts" <<'TS'
import { Config } from "@remotion/cli/config";
import path from "node:path";

// @/ 别名：tsconfig 里配了，但 Remotion 用自己的 webpack，必须再配一遍
Config.overrideWebpackConfig((c) => ({
  ...c,
  resolve: {
    ...c.resolve,
    alias: { ...(c.resolve?.alias ?? {}), "@": path.resolve("src") },
  },
}));

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
TS

cat > "$DEST/src/index.ts" <<'TS'
import { registerRoot } from "remotion";
import { RemotionRoot } from "./Root";

registerRoot(RemotionRoot);
TS

cat > "$DEST/src/Root.tsx" <<'TSX'
import React from "react";
import { Composition } from "remotion";

/** 由 `node skill/scripts/wire.mjs <dir>` 自动生成，装组件后重跑即可 */
export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* 占位：先跑通管线，装了 @ml 组件后会被替换成真正的 Composition */}
      <Composition
        id="Placeholder"
        component={() => <div style={{ flex: 1, background: "#111" }} />}
        durationInFrames={90}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
TSX

cat > "$DEST/.gitignore" <<'GI'
node_modules/
out/
GI

echo "==> 2/5 安装依赖（这一步最慢，约 1–2 分钟）"
( cd "$DEST" && npm install --no-audit --no-fund --silent ) || {
  echo "✗ npm install 失败。如果是 ERESOLVE，检查 react 与 react-dom 版本是否一致。"; exit 1;
}

if [ -n "$INSTALL" ]; then
  echo "==> 3/5 从 @ml 装动效：$INSTALL"
  ARGS=""
  IFS=',' read -ra LIST <<< "$INSTALL"
  for s in "${LIST[@]}"; do ARGS="$ARGS @ml/$s"; done
  ( cd "$DEST" && npx --yes shadcn@latest add $ARGS --yes ) || { echo "✗ 装组件失败"; exit 1; }
else
  echo "==> 3/5 跳过装组件（没给 --install）"
fi

echo "==> 4/5 生成 Root.tsx 的 Composition"
node "$SKILL/scripts/wire.mjs" "$DEST" --fps "$FPS"

echo "==> 5/5 完成"
echo
echo "下一步："
echo "  预览  cd $DEST && npm run studio"
echo "  出片  cd $DEST && npx remotion render src/index.ts <CompositionId> out/video.mp4"
echo "  静帧  cd $DEST && npx remotion still src/index.ts <CompositionId> out/frame.png --frame=45"