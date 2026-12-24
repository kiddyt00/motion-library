# motion-library

> **English summary:** A motion library with 950 effects, a searchable registry, a self-hosted static site, an MCP server and a one-click agent skill. Built with TypeScript and Remotion.


一个动效素材库：**950 条动效效果的源码、配方卡与可安装 registry**。
内容来自 [Remocn](https://github.com/Remocn/remocn)（825 条，MIT）与
[video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft)（125 条，Apache-2.0），
本仓库做统一收录、归一化分类与**自有 registry 分发**。

- 在线浏览：https://remotion.shadouyou.cloud
- 本仓库的 registry 地址：`https://remotion.shadouyou.cloud/r/{name}.json`
- 命名空间：`@ml`

> ⚠️ 本仓库**不是**上游官方渠道。许可与归属见 [LICENSE](./LICENSE) 与 [NOTICE](./NOTICE)。

---

## 一条命令装成 skill

```bash
npx skills add kiddyt00/motion-library
```

装的是**能力**：skill 教 agent 按 `beat` / `narrative` 定位、按 `avoidFor` 避开近邻误用、
按 `install` 字段挑正确命令。真正的组件代码仍然走下面的 shadcn registry ——
skill 是前门，registry 是货架，两者不冲突。

```bash
npx shadcn@latest add @ml/shot-crash-zoom-punch   # 装代码
```

---

## 安装一条动效

### 1. 在项目里配置 registry（一次性）

`components.json`：

```json
{
  "registries": {
    "@ml": "https://remotion.shadouyou.cloud/r/{name}.json"
  }
}
```

### 2. 装

```bash
npx shadcn@latest add @ml/milestone-roll        # remocn 组件
npx shadcn@latest add @ml/shot-crash-zoom-punch # shotcraft 镜头（注意 shot- 前缀）
```

依赖会**自动递归安装**：
- remocn 条目 → `@ml/frame-rate`、`@ml/timeline`、`@ml/glide`、`@ml/gsh`
- shotcraft 条目 → `@ml/shotcraft-core`（8 个共享 fixture + live-layout + ClipCard）

也可以直接用 URL，不必配置命名空间：

```bash
npx shadcn@latest add https://remotion.shadouyou.cloud/r/milestone-roll.json
```

### 3. 用什么

装完源码落在 `components/remocn/<name>/`，**归你所有、可直接改**：

```tsx
import { MilestoneRoll } from "@/components/remocn/milestone-roll";

<MilestoneRoll unit="renders" />
```

> 需要 `npx shadcn@latest`（命名空间是 CLI 3.0+ 特性）。旧版会失败。

---

## 装了之后怎么用（接线）

`npx shadcn add` 只把源码放进项目，**不会自动变成能渲染的片子**。`skills/motion-library/` 补齐这一段：

```bash
bash skills/motion-library/install.sh                      # 装到 ~/.dsh/skills/motion-library

# 选：中文说需求
node skills/motion-library/scripts/pick.mjs "数字滚动 计数器" --max-seconds 5

# 建工程 + 装组件 + 自动接线（含依赖版本对齐）
bash skills/motion-library/scripts/scaffold.sh ./my-video --install confetti,a-to-z

# 出片
cd my-video && npx remotion render src/index.ts AToZ out/video.mp4
```

| 文件 | 干什么 |
|---|---|
| `skills/motion-library/scripts/pick.mjs` | 中文语义检索 `docs/index.json`，给候选 + 时长 + **不适用→换谁** + 安装命令。零外部依赖 |
| `skills/motion-library/scripts/scaffold.sh` | 建最小 Remotion 工程，**预置 react/react-dom 同版本**（消灭 ERESOLVE） |
| `skills/motion-library/scripts/wire.mjs` | 把装进来的组件接成 `<Composition>`（正确处理导出名、时长、fps 换算） |
| `skills/motion-library/SKILL.md` | 六个接线坑的具体症状与修法 |

### 六个接线坑（都在 skills/motion-library/SKILL.md 里有详细修法）

1. `react` 与 `react-dom` 版本不一致 → npm **ERESOLVE**
2. Remotion 打包器**不读** tsconfig 的 `paths` → 要在 `remotion.config.ts` 再配一次
3. 多数组件时长**不在源码里**（用 `useVideoConfig()` 自适应），只有 94 个有 `*_DURATION`
4. 导出名不能盲信（`caret-swap` 第一个导出是工具函数 `caretSwapLength`）
5. 503 条要 `@remotion/google-fonts`，42 条要 `@remotion/transitions`
6. `gsh` 是 WebGPU 着色器引擎（134 条目 / 67 文件），无 GPU 时降级

---

## 目录

```
motion-library/
├── registry/            839 个可安装条目（shadcn registry 格式，可直接静态托管）
│   ├── milestone-roll.json          组件条目（files[].content 已内联）
│   ├── frame-rate.json              基座包（被 716 个条目引用）
│   ├── timeline.json                基座包（603）
│   ├── glide.json                   基座包（569）
│   └── gsh.json                     基座包（135，67 文件的 WebGPU 着色器引擎）
├── src/
│   ├── remocn/          825 个组件源码（供人直接阅读，非安装路径）
│   ├── lib/             共享基座包源码
│   ├── shotcraft/       158 个 demo 组件 + _fixtures（**尚未可安装**）
│   ├── recipes/         124 份镜头配方 markdown（中文动效拆解）
│   └── assets/          shotcraft 共享组件
├── docs/index.json      950 条归一化目录（含适配性字段，供站点 / agent / MCP 使用）
├── licenses/            上游许可全文
├── scripts/sync.mjs     从上游重新同步并重建 registry
├── LICENSE              MIT（本仓库自身）+ 三种许可的目录对应表
└── NOTICE               上游归属与修改声明
```

---

## 两种内容，可安装性不同

| 来源 | 条数 | 可 `shadcn add` | 命名 | 说明 |
|---|---:|---|:---:|---|
| remocn | 825 | ✅ | `<slug>` | 上游本身就是 shadcn registry，只改写路径与依赖命名空间 |
| video-shotcraft | 125 | ✅ | **`shot-<slug>`** | 上游不是 registry 格式，本仓库做了封装（见下） |

**为什么 shotcraft 要加 `shot-` 前缀**：与 remocn 的 slug 有撞名（`grain-dissolve`），
且 remocn 本身就有 `shot-answers` / `shot-clock` 这两个名字，统一加前缀最不容易出错。
生成器里有**碰撞守卫**，一旦目标文件名被其它来源占用会直接中止而不是覆盖。

`docs/index.json` 里每条都有 `installable` 与 `install` 字段，别按 slug 猜。

---

## shotcraft 的封装方式

上游的 demo 用相对路径引共享 fixture，装进项目后会断。本仓库的处理：

```
demo 里的  ../../_fixtures/Polish          →  @/lib/shotcraft/Polish
           ../../_textures/live-layout.json →  @/lib/shotcraft/live-layout.json
           ../../../assets/lib/ClipCard     →  @/lib/shotcraft/clip-card
```

8 个共享文件（Brand / Look / Polish / Fixtures / Motion / PageCam2D / live-layout.json / clip-card）
打成一个基座包 `@ml/shotcraft-core`，所有 shot 条目 `registryDependencies` 指向它。

生成器：[`scripts/build-shotcraft-registry.mjs`](./scripts/build-shotcraft-registry.mjs)。
`registry/` 是生成物，改逻辑请改脚本。

---

## 分类

两个来源的分类**不是同一个维度**，所以保留为两个独立轴，不做合并：

| 轴 | 来源 | 含义 | 例子 |
|---|---|---|---|
| **叙事角色** | shotcraft 原生 | 在片子里承担什么职责 | `opening` `typography` `ui-entrance` `camera` `data` `interaction` `transition` `rhythm` `light-emphasis` `outro` |
| **技术形态** | remocn 原生 | 用什么技术做的 | `Typography` `Numbers` `Shaders` `Filters` `Captions` …（20 类） |

拆开才能问「**开场类里有哪些是 Shader 做的**」。

⚠️ remocn 侧的叙事角色是**推导值**（`docs/index.json` 未标注，源头数据里标 `narrativeSource: "derived"`），
因为上游只提供技术形态，没有叙事角色。

---

## 适配性字段（适合 / 不适合）

每条都回答两个问题：**这片子缺什么就该找它**、**为什么不是它的近邻**。

| 字段 | 类型 | 含义 | 值来自 |
|---|---|---|---|
| `useFor` | string | 适合什么：哪种片子、哪个节拍 | shotcraft 原配方 / remocn 上游 `use` |
| `avoidFor` | string | 不适合什么 + 换成谁 | shotcraft 125 条为人工撰写；remocn 为上游 `avoid` |
| `useTags` | string[] | 3 个短标签，给检索用 | 人工撰写 |
| `beat` | string | 节拍位：`钩子` `铺垫` `演示` `过渡` `收尾` | 人工撰写 |

```json
{
  "slug": "wipe-transitions",
  "useFor": "新旧页都不动、一条几何边界扫过完成交接的通用转场；不依赖构图里有合适元素",
  "avoidFor": "不是需要元素亲缘的转场（→ `circle-match-iris`）；也不是高能爆点（→ `tear-streak-transitions`）。它是「哪儿都能用」的兜底，不是亮点。",
  "useTags": ["几何擦除", "通用转场", "不用构图"],
  "beat": "过渡"
}
```

写法规矩（借自 [lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) 的 `STYLE.md` §1）：

- **正向一句 + 三条「不是」**。只写「适合」等于没写——九成误用发生在近邻之间，不是发生在八竿子打不着的东西之间。
- **`avoidFor` 里的反引号只有一个含义：本库组件 slug**。参数写 `props.x`，示例值写「」，否则下游分不清它是不是可跳转的组件。
- **指针必须指得着**。`→ `slug`` 必须能在 `docs/index.json` 里查到，指不到就别写——指向不存在的组件比不指更糟。

覆盖情况：950 条里 **125 条**（video-shotcraft）是人工撰写的完整四件套；
remocn 的 825 条目前只有上游那一句英文 `use` / `avoid`，还没有结构化的「三条不是」。
**上游没有的字段一律留空，不推导**——推导出来的「不适合」会直接把选型带偏。

---

## 同步上游

```bash
node scripts/sync.mjs            # 重新拉上游 -> 重建 registry/ -> 更新 docs/index.json
node scripts/sync.mjs --check    # 只比对，不写入（看哪些条目上游变了）
```

每个 registry 条目带 `meta.libSyncedAt` 与 `meta.upstream`，可用于比对。

> 本仓库是**快照分发**：上游更新不会自动流过来。装到项目里的是你安装那一刻的版本。

---

## 你要注意的三件事

1. **归你所有 ≠ 官方支持**。装出问题请先看上游仓库；本仓库只保证「与快照时刻的上游逐字节一致」。
2. **许可证不同**：`src/remocn/` 与相关 registry 条目是 **MIT**；`src/shotcraft/`、`src/recipes/`、`src/assets/` 是 **Apache-2.0**。商用前请分别确认。
3. **不要改 `registry/*.json` 的手写内容**。它们是生成物，重新同步会被覆盖；要改请改 `scripts/sync.mjs`。

---

## 常见问题

**`npm error ERESOLVE ... peer react`**

组件条目的 `dependencies` 里含 `remotion` 与 `@remotion/google-fonts`，CLI 会替你 `npm install` 它们。
如果你的项目**缺 `react-dom`**，npm 会去装最新的 `react-dom`（如 19.x），与项目里的 `react@18` 冲突。

修：装之前先确保 React 三件套齐全且版本一致：

```bash
npm i react@18 react-dom@18
```

或用 `--legacy-peer-deps` 让 shadcn 跳过严格 peer 校验（不推荐，可能装出坏树）。

**`@ml` 命令报 registry 不存在**

命名空间是 shadcn CLI **3.0+** 特性。用 `npx shadcn@latest`，别用本地全局的旧版。

**装了但是空白 / 报 `Cannot find module '@/lib/remocn/...'`**

检查 `tsconfig.json` 的 `paths` 里有 `"@/*": ["./src/*"]`，且 `components.json` 的 `aliases.lib` 指向 `@/lib`。
Remotion 的打包器**不读** tsconfig paths，还需在 `remotion.config.ts` 里配同样别名。

---

## 路线图

- [x] 把 shotcraft 的 125 条封装为 registry 条目（相对路径改写 + `@ml/shotcraft-core` 基座包）
- [x] 修正 remocn 条目的上游路径（`docs/index.json` 的 `upstreamPath` 已是 `registry/remocn/...`）
- [x] 从 demo 源码回填 shotcraft 的真实时长（122 条来自 `*_DURATION`，4 条来自配方 frontmatter，**0 残留**）
- [x] 重新校准 remocn 的叙事角色推导（改为分类底图 + 关键词，上限 2 个角色，19 条诚实标为未归类）
- [x] 回填上游人读标题（824 条从 registry `title` 回填，如 `a-to-z` → `a to Z`）
- [x] 125 条 shotcraft 补 `useTags` / `avoidFor` / `beat` 并写进 `docs/index.json`（2026-12-11）
- [ ] remocn 825 条补 `notThis`（三条「不是」+ `instead` 指针），只做 Top 50
- [x] 125 条 shotcraft 补 `useTags` / `avoidFor` / `beat` 并写进 `docs/index.json`（2026-12-11）
- [ ] remocn 825 条补 `notThis`（三条「不是」+ `instead` 指针），只做 Top 50
