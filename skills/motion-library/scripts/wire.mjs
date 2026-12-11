#!/usr/bin/env node
/**
 * wire.mjs — 把装进来的动效接成 Remotion 的 <Composition>
 *
 * 这是「接线」的核心：装完源码只是拿到了零件，还得放进 Composition 才能渲染。
 * 它替你处理三个细节：
 *   · 组件导出名：不能盲信第一个 export（有的组件先导出工具函数，如 caret-swap → caretSwapLength）
 *   · 时长：源码里是硬编码常量 *_DURATION，不是 props —— 读出来填进 durationInFrames
 *   · fps：库的时长按 30fps 口径，工程 fps 不同时要换算
 *
 * 用法：
 *   node wire.mjs <工程目录> [--fps 30]
 */
import { readFile, writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const DEST = process.argv[2];
if (!DEST) { console.error("用法: wire.mjs <工程目录> [--fps 30]"); process.exit(1); }
let FPS = 30;
const fi = process.argv.indexOf("--fps");
if (fi > 0) FPS = Number(process.argv[fi + 1]) || 30;

const SRC = path.join(DEST, "src");

/* 时长来源优先级：
   1) 源码里的 *_DURATION 常量（94 个组件有，是权威值）
   2) docs/index.json 的 durationFrames（绝大部分组件的"自然时长"只在这里）
   3) 5s 占位
   注意：多数组件用 useVideoConfig() 自适应时长，所以 2 不是"唯一正确值"，
   而是"原作者意图的长度"，用户可自行改 durationInFrames。 */
const META = await (async () => {
  // 向上最多 4 层找 docs/index.json（不写死层级，目录移动不会坏）
  let d = import.meta.dirname;
  for (let i = 0; i < 4; i++) {
    const c = path.join(d, "docs", "index.json");
    if (existsSync(c)) return JSON.parse(await readFile(c, "utf8"));
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  // 装成独立 skill 时用自带的副本
  const self = path.join(import.meta.dirname, "..", "data", "index.json");
  if (existsSync(self)) return JSON.parse(await readFile(self, "utf8"));
  return null;
})();
if (META) console.log(`[wire] 时长数据源：${META.count ?? META.entries?.length ?? "?"} 条`);
const metaDur = (slug) => {
  const e = META?.entries?.find((x) => x.slug === slug);
  return e?.durationFrames ?? null;
};
const isPascal = (s) => /^[A-Z][A-Za-z0-9]*$/.test(s);

/** 从一个 .tsx/.ts 里找 React 组件导出 + 时长常量 */
function analyse(code) {
  const all = [...code.matchAll(/export\s+(?:const|function)\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]);
  const pascal = all.filter(isPascal);
  // 优先级：与文件名/目录名最接近的 PascalCase，否则第一个 PascalCase
  const durM = /([A-Z0-9_]+_DUR(?:ATION)?)\s*=\s*(\d+)/.exec(code);
  const du = code.match(/_DURATION\s*=\s*(\d+)/g);
  const dur = du ? Math.max(...du.map((x) => Number(/(\d+)/.exec(x)[1]))) : null;
  return { pascal, dur, durConst: durM ? durM[1] : null };
}

/** 递归找一个目录下的组件文件，按"一层子目录 = 一个组件"归组 */
async function collect(dir, kind) {
  const out = [];
  if (!existsSync(dir)) return out;
  const entries = await readdir(dir, { withFileTypes: true });
  for (const d of entries) {
    if (!d.isDirectory()) continue;
    const files = (await readdir(path.join(dir, d.name))).filter((f) => /\.tsx?$/.test(f));
    if (!files.length) continue;
    // 主文件：index.tsx / index.ts 优先，否则取文件名与目录名最接近的
    const main = files.find((f) => /^index\.tsx?$/.test(f))
      ?? files.find((f) => f.toLowerCase().startsWith(d.name.toLowerCase().replace(/-/g, "")))
      ?? files[0];
    const code = await readFile(path.join(dir, d.name, main), "utf8");
    const a = analyse(code);
    if (!a.pascal.length) continue;

    // 组件名：优先与目录名匹配的 PascalCase
    const want = d.name.replace(/-/g, "").toLowerCase();
    const pick = a.pascal.find((n) => n.toLowerCase() === want)
      ?? a.pascal.find((n) => n.toLowerCase().includes(want) || want.includes(n.toLowerCase()))
      ?? a.pascal[0];

    out.push({
      slug: d.name,
      kind,
      component: pick,
      importPath: `@/components/${kind}/${d.name}/${main.replace(/\.tsx?$/, "")}`,
      dur30: a.dur ?? metaDur(d.name),
    });
  }
  return out;
}

const items = [
  ...(await collect(path.join(SRC, "components/remocn"), "remocn")),
  ...(await collect(path.join(SRC, "components/shotcraft"), "shotcraft")),
];

if (!items.length) {
  console.error("没找到任何组件。先跑 npx shadcn@latest add @ml/<slug> 装东西。");
  process.exit(1);
}

const id = (slug) => slug.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase());

const lines = [];
lines.push(`import React from "react";`);
lines.push(`import { Composition } from "remotion";`);
lines.push("");
for (const it of items) {
  lines.push(`import { ${it.component} } from "${it.importPath}";`);
}
lines.push("");
lines.push("/** 由 skill/scripts/wire.mjs 自动生成 —— 装组件后重跑即可，不要手改 */");
lines.push(`export const RemotionRoot: React.FC = () => {`);
lines.push(`  return (`);
lines.push(`    <>`);
for (const it of items) {
  // 30fps 口径 → 工程 fps
  const frames = it.dur30 ? Math.round((it.dur30 / 30) * FPS) : Math.round(5 * FPS);
  lines.push(`      <Composition`);
  lines.push(`        id="${id(it.slug)}"`);
  lines.push(`        component={${it.component}}`);
  const note = it.dur30 ? `   /* ${it.dur30}f @30fps */` : "   /* 无时长数据，5s 占位，可自行改 */";
  lines.push(`        durationInFrames={${frames}}${note}`);
  lines.push(`        fps={${FPS}}`);
  lines.push(`        width={1920}`);
  lines.push(`        height={1080}`);
  lines.push(`      />`);
}
lines.push(`    </>`);
lines.push(`  );`);
lines.push(`};`);
lines.push("");

await writeFile(path.join(SRC, "Root.tsx"), lines.join("\n"), "utf8");

console.log(`Root.tsx 已生成：${items.length} 个 Composition（fps=${FPS}）`);
for (const it of items) {
  console.log(`  ${id(it.slug).padEnd(22)} ← ${String(it.component).padEnd(16)} ${it.dur30 ? `${it.dur30}f@30 → ${Math.round((it.dur30 / 30) * FPS)}f@${FPS}` : "时长占位"}`);
}
console.log(`\n出片：npx remotion render src/index.ts ${id(items[0].slug)} out/video.mp4`);