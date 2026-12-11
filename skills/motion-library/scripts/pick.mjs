#!/usr/bin/env node
/**
 * pick.mjs — 从 motion-library 的 950 条里挑动效
 *
 * 零外部依赖：直接读本仓库的 docs/index.json，不需要装 MCP、不需要联网。
 *
 * 用法：
 *   node scripts/pick.mjs "数字滚动 计数器"
 *   node scripts/pick.mjs --narrative data --max-seconds 5
 *   node scripts/pick.mjs "开场" --form shaders --limit 4
 *   node scripts/pick.mjs "转场" --json          # 给脚本/agent 用
 *
 * 输出：候选 + 时长 + 叙事角色 + 技术形态 + 一键安装命令 + 「不适用→换谁」
 */
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const HERE = import.meta.dirname;
/** 向上最多 4 层找 docs/index.json —— 不写死层级，移动目录也不会坏 */
function findRepoIndex() {
  let d = HERE;
  for (let i = 0; i < 4; i++) {
    const c = path.join(d, "docs", "index.json");
    if (existsSync(c)) return c;
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  return null;
}
const CANDIDATES = [
  process.env.MOTION_LIBRARY_INDEX,                 // 显式指定
  path.join(HERE, "..", "data", "index.json"),      // 装成独立 skill 后自带的副本
  findRepoIndex(),                                  // 在仓库里直接跑（向上搜）
  path.join(process.cwd(), "docs", "index.json"),
];
const REMOTE = "https://remotion.shadouyou.cloud/library.json";

/** 逐个找，找不到就回退到线上（用户装 skill 但没 clone 仓库时） */
async function loadIndex() {
  for (const c of CANDIDATES) {
    if (c && existsSync(c)) return { idx: JSON.parse(await readFile(c, "utf8")), from: c };
  }
  const r = await fetch(REMOTE);
  if (!r.ok) throw new Error(`本地没有索引，线上返回 ${r.status}`);
  return { idx: await r.json(), from: REMOTE };
}
const FPS = 30;

/* ── 中文意图 → 英文术语（库里描述是英文，提问常是中文） ── */
const SYNONYMS = {
  数字: ["number", "counter", "digit", "stat", "roll"],
  滚动: ["roll", "scroll", "spin", "wheel", "ticker"],
  计数器: ["counter", "number", "stat", "milestone"],
  里程碑: ["milestone"],
  统计: ["stat", "number", "data"],
  开场: ["opening", "intro", "launch", "bumper"],
  片头: ["opening", "intro", "bumper", "logo"],
  收尾: ["outro", "end", "closing"],
  转场: ["transition", "wipe", "handoff"],
  过渡: ["transition", "wipe"],
  字幕: ["caption", "subtitle", "karaoke"],
  打字: ["typewriter", "typing"],
  打字机: ["typewriter", "typing"],
  文字: ["text", "typography", "type", "title"],
  标题: ["title", "headline", "typography"],
  排版: ["typography", "layout"],
  图表: ["chart", "graph", "data"],
  数据: ["data", "stat", "chart", "number"],
  加载: ["loading", "skeleton", "progress"],
  背景: ["background", "shader", "ground"],
  网格: ["grid", "mesh"],
  玻璃: ["glass", "frosted", "blur"],
  毛玻璃: ["glass", "frosted"],
  模糊: ["blur", "defocus"],
  故障: ["glitch", "noise"],
  闪烁: ["flash", "flicker"],
  缩放: ["zoom", "scale", "push"],
  急推: ["crash", "zoom", "snap", "whip"],
  推近: ["zoom", "push", "dolly"],
  拉远: ["pull", "back", "reveal"],
  镜头: ["camera", "shot", "move"],
  抖动: ["shake", "jitter"],
  粒子: ["particle", "confetti", "spark"],
  光标: ["cursor", "pointer"],
  终端: ["terminal", "console"],
  手机: ["phone", "mobile", "device"],
  设备: ["device", "frame", "mockup"],
  界面: ["ui", "interface", "app", "screen"],
  卡片: ["card", "panel", "tile"],
  列表: ["list", "row", "stack"],
  按钮: ["button", "cta"],
  输入: ["input", "field"],
  对话: ["chat", "message"],
  波形: ["waveform", "audio"],
  光效: ["light", "glow", "flare", "sheen"],
  聚光: ["spotlight", "light"],
  透视: ["perspective", "3d", "depth"],
  立体: ["3d", "perspective"],
  旋转: ["rotate", "spin", "orbit"],
  淡入: ["fade", "appear"],
  淡出: ["fade", "out"],
  遮罩: ["mask", "reveal"],
  进度: ["progress", "bar"],
  品牌: ["brand", "logo", "wordmark"],
  标志: ["logo", "mark"],
  箭头: ["arrow"],
  流程: ["diagram", "flow"],
  庆祝: ["confetti", "celebrate"],
};

const expand = (q) => {
  const raw = String(q ?? "").toLowerCase().trim();
  if (!raw) return [];
  const out = new Set(raw.split(/[\s,，、/|]+/).filter(Boolean));
  for (const [zh, ens] of Object.entries(SYNONYMS)) {
    if (raw.includes(zh)) for (const en of ens) out.add(en);
  }
  return [...out];
};

function score(e, tokens) {
  if (!tokens.length) return 0;
  const slug = String(e.slug ?? "").toLowerCase();
  const hay = [
    slug, e.title, e.tagline, e.useFor, e.avoidFor,
    e.form, e.source, (e.narrative ?? []).join(" "),
    (e.useTags ?? []).join(" "),
  ].join(" ").toLowerCase();

  let n = 0;
  for (const t of tokens) {
    if (slug === t) n += 120;
    else if (slug.includes(t)) n += 45;
    if (hay.includes(t)) n += 9;
  }
  const hits = tokens.filter((t) => hay.includes(t)).length;
  return n + hits * hits * 2;
}

const durText = (e) =>
  e.durationFrames && e.durationFrames > 0
    ? `${(e.durationFrames / FPS).toFixed(1)}s(${e.durationFrames}f)`
    : "时长不定";

/* ── 参数 ── */
const argv = process.argv.slice(2);
const opt = { limit: 10, json: false };
const words = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const next = () => argv[++i];
  if (a === "--json") opt.json = true;
  else if (a === "--limit") opt.limit = Math.max(1, Math.min(30, Number(next()) || 10));
  else if (a === "--narrative") opt.narrative = next();
  else if (a === "--form") opt.form = next().toLowerCase();
  else if (a === "--max-seconds") opt.maxSeconds = Number(next());
  else if (a === "--source") opt.source = next();
  else if (a === "--installable") opt.onlyInstallable = true;
  else if (a.startsWith("-")) { console.error(`未知参数 ${a}`); process.exit(1); }
  else words.push(a);
}

let idx, from;
try { ({ idx, from } = await loadIndex()); }
catch (e) { console.error(`找不到动效索引：${e.message}`); process.exit(1); }
if (process.env.MOTION_LIBRARY_VERBOSE) console.error(`[pick] 数据源：${from}`);
// 线上 library.json 的条目字段与 docs/index.json 略有差异，统一一下
idx.entries = idx.entries.map((e) => ({
  ...e,
  title: e.title ?? e.slug,
  form: e.form ?? e.sourceCategory ?? "",
  installable: e.installable ?? (e.source === "remocn"),
  install: e.install ?? (e.source === "remocn" ? `npx shadcn@latest add @ml/${e.slug}` : null),
}));
let list = idx.entries.filter((e) => e.installable);
if (opt.onlyInstallable !== true) { /* 默认只看可装的，--all 未实现 */ }
if (opt.source) list = list.filter((e) => e.source === opt.source);
if (opt.narrative) list = list.filter((e) => (e.narrative ?? []).includes(opt.narrative));
if (opt.form) list = list.filter((e) => String(e.form).toLowerCase() === opt.form);
if (opt.maxSeconds) {
  const cap = opt.maxSeconds * FPS;
  list = list.filter((e) => !e.durationFrames || e.durationFrames <= cap);
}

const q = words.join(" ");
const tokens = expand(q);
if (q) {
  list = list
    .map((e) => ({ e, s: score(e, tokens) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.e);
}

const hits = list.slice(0, opt.limit);

if (opt.json) {
  console.log(JSON.stringify({
    query: q,
    matched: list.length,
    shown: hits.length,
    results: hits.map((e) => ({
      slug: e.slug, title: e.title, source: e.source, form: e.form,
      narrative: e.narrative, durationFrames: e.durationFrames,
      useFor: e.useFor, avoidFor: e.avoidFor, install: e.install,
    })),
  }, null, 1));
  process.exit(0);
}

if (!hits.length) {
  console.error(`没有匹配「${q}」。试试放宽：去掉 --form / --max-seconds，或换个说法。`);
  console.error(`可用叙事角色：${[...new Set(idx.entries.flatMap((e) => e.narrative ?? []))].sort().join(" ")}`);
  process.exit(2);
}

const lines = [];
lines.push(`命中 ${list.length} 条，显示前 ${hits.length} 条${q ? `（查询「${q}」）` : ""}`);
lines.push("");
hits.forEach((e, i) => {
  lines.push(`${i + 1}. ${e.slug}  — ${e.title}`);
  lines.push(`   ${e.tagline ?? ""}`);
  lines.push(`   ${durText(e)} · ${(e.narrative ?? []).join("/") || "未归类"} · ${e.form} · ${e.source}`);
  if (e.avoidFor) lines.push(`   ✗ ${String(e.avoidFor).replace(/\s+/g, " ").slice(0, 150)}`);
  lines.push(`   → ${e.install}`);
  lines.push("");
});
lines.push("装完不知道下一步？看 skill/SKILL.md 的「接线」一节。");
console.log(lines.join("\n"));