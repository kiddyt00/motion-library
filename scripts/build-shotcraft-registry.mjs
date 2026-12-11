#!/usr/bin/env node
/**
 * 把 video-shotcraft 的 demo 封装成 shadcn registry 条目
 *
 * 背景：上游不是 registry 格式，是「配方 md + 裸 demo TSX」。
 * demo 通过相对路径引共享 fixture（../../_fixtures/Polish 等），
 * 装到用户项目后这些路径会断，所以必须：
 *
 *   1. 把 6 个 _fixtures + live-layout.json + ClipCard 打成一个基座包 shotcraft-core
 *   2. 每条 demo 的相对导入改写为 @/lib/shotcraft/*
 *   3. 每条 shot 一个条目，registryDependencies 指向 @ml/shotcraft-core
 *
 * 约定：
 *   - registry 条目的 name 统一加 `shot-` 前缀，避免与 remocn 的 slug 冲突
 *     （实测撞名 1 个：grain-dissolve）
 *   - registry/ 是生成物，不要手改；改逻辑改本文件
 *
 * 用法：
 *   node scripts/build-shotcraft-registry.mjs          写入 registry/
 *   node scripts/build-shotcraft-registry.mjs --check   只报告，不写
 */
import { readFile, writeFile, readdir, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SC = path.join(ROOT, "src/shotcraft");
const ASSETS = path.join(ROOT, "src/assets");
const OUT = path.join(ROOT, "registry");
const CHECK = process.argv.includes("--check");

const NS = "@ml";
const CORE = "shotcraft-core";
const TRANSLIT = { "live-layout.json": "live-layout.json" };

/** 需要打进基座包的文件（相对仓库根） */
const CORE_FILES = [
  { from: "src/shotcraft/_fixtures/Brand.tsx", to: "Brand.tsx", type: "registry:lib" },
  { from: "src/shotcraft/_fixtures/Look.tsx", to: "Look.tsx", type: "registry:lib" },
  { from: "src/shotcraft/_fixtures/Polish.tsx", to: "Polish.tsx", type: "registry:lib" },
  { from: "src/shotcraft/_fixtures/Fixtures.tsx", to: "Fixtures.tsx", type: "registry:lib" },
  { from: "src/shotcraft/_fixtures/Motion.tsx", to: "Motion.tsx", type: "registry:lib" },
  { from: "src/shotcraft/_fixtures/PageCam2D.tsx", to: "PageCam2D.tsx", type: "registry:lib" },
  { from: "src/shotcraft/_textures/live-layout.json", to: "live-layout.json", type: "registry:file" },
  { from: "src/assets/lib/ClipCard.tsx", to: "clip-card.tsx", type: "registry:lib" },
];

/** 相对导入 → @/lib/shotcraft/* 的映射 */
const REWRITES = [
  { re: /from\s+(['"])\.\.\/\.\.\/_fixtures\/([A-Za-z0-9_]+)\1/g, fn: (m, q, name) => `from ${q}@/lib/shotcraft/${name}${q}` },
  { re: /from\s+(['"])\.\.\/\.\.\/_textures\/live-layout\.json\1/g, fn: (m, q) => `from ${q}@/lib/shotcraft/live-layout.json${q}` },
  { re: /from\s+(['"])\.\.\/\.\.\/\.\.\/assets\/lib\/ClipCard\1/g, fn: (m, q) => `from ${q}@/lib/shotcraft/clip-card${q}` },
];

function rewrite(src) {
  let out = src;
  for (const r of REWRITES) out = out.replace(r.re, r.fn);
  return out;
}

/** 从源码推断 npm 依赖 */
function depsOf(src) {
  const d = new Set();
  if (/from\s+['"]react['"]/.test(src)) d.add("react");
  if (/from\s+['"]remotion['"]/.test(src)) d.add("remotion");
  if (/from\s+['"]@remotion\/motion-blur['"]/.test(src)) d.add("@remotion/motion-blur");
  if (/from\s+['"]@remotion\/google-fonts/.test(src)) d.add("@remotion/google-fonts");
  return [...d];
}

async function build() {
  // ── 1. 基座包 ──
  const coreFiles = [];
  for (const f of CORE_FILES) {
    const abs = path.join(ROOT, f.from);
    if (!existsSync(abs)) { console.warn(`  跳过缺失文件: ${f.from}`); continue; }
    const content = await readFile(abs, "utf8");
    coreFiles.push({
      path: f.from,
      type: f.type,
      target: `lib/shotcraft/${f.to}`,
      content,
    });
  }
  const core = {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name: CORE,
    title: "Shotcraft core fixtures",
    description: "video-shotcraft 的共享 fixture（Brand / Look / Polish / Fixtures / Motion / PageCam2D）、live-layout 数据与 ClipCard 组件。所有 shot 条目依赖它。",
    type: "registry:lib",
    dependencies: ["react", "remotion"],
    files: coreFiles,
    meta: { upstream: "Vincentwei1021/video-shotcraft", license: "Apache-2.0" },
  };

  // ── 2. 逐个 shot ──
  const entries = [];
  const cats = (await readdir(SC, { withFileTypes: true }))
    .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
    .map((d) => d.name)
    .sort();

  const usedCore = new Set();
  for (const cat of cats) {
    const shots = (await readdir(path.join(SC, cat), { withFileTypes: true }))
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    for (const slug of shots) {
      const dir = path.join(SC, cat, slug);
      const files = (await readdir(dir)).filter((f) => f.endsWith(".tsx") || f.endsWith(".ts")).sort();
      if (!files.length) continue;

      const regFiles = [];
      const deps = new Set();
      let needsCore = false;
      for (const f of files) {
        const raw = await readFile(path.join(dir, f), "utf8");
        const out = rewrite(raw);
        if (out !== raw) needsCore = true;
        if (/@\/lib\/shotcraft\//.test(out)) needsCore = true;
        depsOf(out).forEach((x) => deps.add(x));
        regFiles.push({
          path: `src/shotcraft/${cat}/${slug}/${f}`,
          type: "registry:component",
          target: `components/shotcraft/${slug}/${f}`,
          content: out,
        });
      }
      if (needsCore) usedCore.add(CORE);

      entries.push({
        $schema: "https://ui.shadcn.com/schema/registry-item.json",
        name: `shot-${slug}`,
        title: slug,
        description: `video-shotcraft 镜头：${cat}/${slug}`,
        type: "registry:component",
        dependencies: [...deps].sort(),
        registryDependencies: needsCore ? [`${NS}/${CORE}`] : [],
        files: regFiles,
        meta: {
          upstream: "Vincentwei1021/video-shotcraft",
          upstreamPath: `demos/${cat}/${slug}/`,
          recipe: existsSync(path.join(ROOT, "src/recipes", cat, `${slug}.md`))
            ? `references/shots/${cat}/${slug}.md`
            : null,
          license: "Apache-2.0",
          transform: "相对 fixture 导入已改写为 @/lib/shotcraft/*",
        },
      });
    }
  }

  return { core, entries, usedCore };
}

const { core, entries } = await build();

/* ── 碰撞守卫：绝不允许覆盖其它来源的条目 ──
   remocn 里有名字以 shot- 开头的组件（shot-answers / shot-clock），
   若 shotcraft 将来出现同 slug 会静默覆盖，所以这里先检查。 */
{
  const conflicts = [];
  for (const e of [core, ...entries]) {
    const p = path.join(OUT, `${e.name}.json`);
    if (!existsSync(p)) continue;
    const prev = JSON.parse(await readFile(p, "utf8"));
    const prevUp = (prev.meta ?? {}).upstream ?? "";
    if (!prevUp.startsWith("Vincentwei")) conflicts.push(`${e.name}.json 已被 ${prevUp || "未知来源"} 占用`);
  }
  if (conflicts.length) {
    console.error("✖ 命名冲突，已中止（避免覆盖其它来源的条目）：");
    for (const c of conflicts) console.error("   " + c);
    console.error("   解决：改本文件里的 name 前缀，或重命名上游 slug。");
    process.exit(1);
  }
}

let written = 0;
async function emit(name, obj) {
  const p = path.join(OUT, `${name}.json`);
  const next = JSON.stringify(obj, null, 0);
  if (CHECK) {
    const before = existsSync(p) ? await readFile(p, "utf8") : null;
    if (before !== next) { console.log(`would write: ${name}.json`); written++; }
    return;
  }
  await writeFile(p, next);
  written++;
}

await mkdir(OUT, { recursive: true });
await emit(CORE, core);
for (const e of entries) await emit(e.name, e);

console.log(`${CHECK ? "[check] " : ""}shotcraft registry: 1 基座包 + ${entries.length} 条 shot，写入 ${written} 个文件`);
console.log(`基座包文件数: ${core.files.length}`);