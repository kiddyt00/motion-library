#!/usr/bin/env node
/**
 * 从上游同步动效并重建 registry/
 *
 * 用法：
 *   node scripts/sync.mjs          写入
 *   node scripts/sync.mjs --check  只比对（打印哪些条目内容变了）
 *
 * 做三件事：
 *   1. 按需从 remocn.dev/r/<name>.json 拉取条目（已存在则跳过，除非 --force）
 *   2. 改写 registryDependencies: @remocn/x → @ml/x
 *   3. 改写 files[].path 到本仓库布局，并写 meta.libSyncedAt / meta.upstream
 */
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CACHE = path.join(ROOT, ".registry-cache");
const OUT = path.join(ROOT, "registry");
const UPSTREAM = "https://remocn.dev/r/{name}.json";

/** 基座包：落到 src/lib/ 而不是 src/remocn/ */
const LIB_PKGS = new Set([
  "frame-rate", "timeline", "glide", "gsh", "remocn-ui", "caption-core",
  "canvas-presentation", "stop-motion", "audit-core", "scene-motion",
]);

const CHECK_ONLY = process.argv.includes("--check");
const FORCE = process.argv.includes("--force");
const SYNCED_AT = new Date().toISOString().slice(0, 10);

async function fetchEntry(name) {
  const cached = path.join(CACHE, `${name}.json`);
  if (!FORCE && existsSync(cached)) {
    return JSON.parse(await readFile(cached, "utf8"));
  }
  const url = UPSTREAM.replace("{name}", name);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const text = await res.text();
  JSON.parse(text); // 校验
  await mkdir(CACHE, { recursive: true });
  await writeFile(cached, text);
  return JSON.parse(text);
}

function rewrite(d) {
  const out = structuredClone(d);
  if (Array.isArray(out.registryDependencies)) {
    out.registryDependencies = out.registryDependencies.map((x) =>
      x.startsWith("@remocn/") ? "@ml/" + x.slice("@remocn/".length) : x
    );
  }
  for (const f of out.files ?? []) {
    const m = /^registry\/(remocn-ui|remocn|remocn-templates)\/([^/]+)\/(.*)$/.exec(f.path ?? "");
    if (!m) continue;
    const [, ns, pkg, rest] = m;
    if (ns === "remocn-ui" && pkg === "core") f.path = `src/lib/remocn-ui/${rest}`;
    else if (ns === "remocn" && LIB_PKGS.has(pkg)) f.path = `src/lib/${pkg}/${rest}`;
    else if (ns === "remocn") f.path = `src/remocn/${pkg}/${rest}`;
    else f.path = `src/${ns}/${pkg}/${rest}`;
  }
  out.meta = { ...(out.meta ?? {}), libSyncedAt: SYNCED_AT, upstream: "remocn/remocn" };
  return out;
}

const names = (await readdir(OUT)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
let changed = 0, same = 0, failed = 0;

for (const name of names) {
  try {
    const before = existsSync(path.join(OUT, `${name}.json`))
      ? await readFile(path.join(OUT, `${name}.json`), "utf8")
      : null;
    const next = JSON.stringify(rewrite(await fetchEntry(name)), null, 0);
    if (before === next) { same++; continue; }
    changed++;
    if (CHECK_ONLY) console.log(`changed: ${name}`);
    else await writeFile(path.join(OUT, `${name}.json`), next);
  } catch (e) {
    failed++;
    console.error(`FAIL ${name}: ${e.message}`);
  }
}

console.log(`${CHECK_ONLY ? "[check] " : ""}共 ${names.length} 条：变更 ${changed} · 未变 ${same} · 失败 ${failed}`);
if (failed) process.exitCode = 1;
