---
name: motion-library
description: "Pick and install a motion effect for a Remotion composition from a 950-effect library (remocn + video-shotcraft), chosen by what the film needs and what it is not; then wire it into a renderable composition. 动效素材库：按「适合什么/不适合什么」选型，一条命令装进项目并接成 Composition。用于「用动效素材库做一条片子」「把某个动效接进 Remotion」「找一条合适的片头/转场/数据动画」。不用于数据类模板片（用 quick-video）、实拍剪辑、TTS 口播片（用 oneclick-video）。"
metadata:
  author: "kiddyt00"
  repository: "https://github.com/kiddyt00/motion-library"
  homepage: "https://remotion.shadouyou.cloud"
  version: "1.1.0"
---

# motion-library

950 条动效，每条都带「适合什么 / 不适合什么」。你的活是**选对一条，装进项目，接进时间轴并渲出来**——不是从零写动画。

在线逛：<https://remotion.shadouyou.cloud> · 目录数据：<https://remotion.shadouyou.cloud/library.json>

## 它不是"再生一个动效"

先别手写。库里 825 条 remocn（MIT）+ 125 条 shotcraft（Apache-2.0）已经覆盖大部分镜头语言，
而且每条都标了**它会误用在哪**——那是这个库唯一比"自己写"值钱的地方。

## 四个命令走完一条路

```bash
S=~/.dsh/skills/motion-library          # 装过之后；在仓库里则是 skills/motion-library

# 1. 选：中文说需求
node $S/scripts/pick.mjs "数字滚动 计数器" --max-seconds 5

# 2. 建工程 + 装组件 + 自动接线（依赖版本已对齐）
bash $S/scripts/scaffold.sh ./my-video --install confetti,a-to-z --fps 30

# 3. 预览
cd my-video && npm run studio

# 4. 出片
cd my-video && npx remotion render src/index.ts AToZ out/video.mp4
```

装 skill：`bash skills/motion-library/install.sh`（或 `npx skills add kiddyt00/motion-library`）。

---

## 第一步：查 —— 先定节拍位，再选题材

```bash
node scripts/pick.mjs "急推 镜头"                       # 中文语义
node scripts/pick.mjs --narrative data --max-seconds 5  # 结构化：数据类、5 秒内
node scripts/pick.mjs "开场" --form shaders --limit 4    # 交叉：开场类里的 Shader
node scripts/pick.mjs "转场" --json                     # 给脚本/agent 用
```

也可以直接读数据：`curl -s https://remotion.shadouyou.cloud/library.json`

每条的关键字段：

| 字段 | 怎么用 |
|---|---|
| `useFor` | 这片子缺什么就该找它 |
| `avoidFor` | **硬信号**：说"不是 X（换成 `y`）"时，直接换，别硬用 |
| `useTags` | 3 个短标签，中文检索最快 |
| `beat` | 钩子 / 铺垫 / 演示 / 过渡 / 收尾——先定节拍位，再选条 |
| `narrative` | 叙事角色（opening / typography / transition…） |
| `form` | 技术形态（Shaders / Numbers / Captions…） |
| `durationFrames` | 30fps 口径的帧数（多数组件的"自然长度"） |

两个轴**正交**：先按 `beat` 或 `narrative` 缩到一类，再按 `form` 挑实现方式。
问"开场类里有哪些是 Shader 做的"是这套数据的设计目的。

> 配了 MCP 更好用（`search_effects` / `get_effect` / `plan_video`）：`mcp-server/README.md`。
> 但 `pick.mjs` 不依赖 MCP —— 它直接读仓库自带的 `docs/index.json`，零外部依赖、可离线。

## 第二步：装

```bash
npx shadcn@latest add @ml/<slug>            # remocn
npx shadcn@latest add @ml/shot-<slug>       # video-shotcraft，注意 shot- 前缀
```

前缀不是洁癖：`grain-dissolve` 两边都有，`shot-` 是防撞的命名空间。
**别按 slug 猜**，`install` 字段写好了完整命令。

`components.json` 里配一次命名空间即可：

```json
{ "registries": { "@ml": "https://remotion.shadouyou.cloud/r/{name}.json" } }
```

## 第三步：接线（这才是真正的缺口）

`shadcn add` 只把源码放进项目，**不会自动变成能渲染的片子**。两个办法：

**A. 一条命令（推荐）**——`scaffold.sh` 建工程 + 装组件 + 生成 Composition：

```bash
bash scripts/scaffold.sh ./my-video --install confetti,a-to-z --fps 30
```

**B. 已有工程**——重跑接线：

```bash
node scripts/wire.mjs ./my-video --fps 30
```

`wire.mjs` 把每个装进来的组件接成一个 `<Composition>`，处理三件事：
- **导出名**：只认 PascalCase，并在多个候选中选与目录名最接近的（见坑 4）
- **时长**：源码 `*_DURATION` 优先，没有就读 `docs/index.json` 的 `durationFrames`
- **fps 换算**：库是 30fps 口径，工程 fps 不同时按比例换算

## 第四步：用

```tsx
import { MilestoneRoll } from "@/components/remocn/milestone-roll";

<Sequence from={45} durationInFrames={128}>
  <MilestoneRoll unit="renders" />
</Sequence>
```

装完源码归你，可直接改。**改就改本地文件，不要回头改 registry。**

---

## 六个接线坑（都是实测踩过的）

### 坑 1 · `react` 与 `react-dom` 版本不一致 → npm ERESOLVE

```
npm error peer react@"^19.3.1" from react-dom@19.3.1
```

**成因**：项目里有 `react@18` 但没有 `react-dom`，shadcn 装 `remotion` / `@remotion/google-fonts`
时 npm 顺手把 `react-dom` 拉成最新（19），与 18 冲突。

**修**：两者必须同一版本范围。`scaffold.sh` 已预置 `^18.3.1` / `^18.3.1`。
手工修 `npm i react@18 react-dom@18`。不要用 `--legacy-peer-deps` 糊过去。

### 坑 2 · Remotion 打包器**不读** tsconfig 的 paths

`@/...` 在 tsconfig 里配了也没用，Remotion 用自己的 webpack。必须在 `remotion.config.ts` 再配一遍：

```ts
import { Config } from "@remotion/cli/config";
import path from "node:path";
Config.overrideWebpackConfig((c) => ({
  ...c,
  resolve: { ...c.resolve, alias: { ...(c.resolve?.alias ?? {}), "@": path.resolve("src") } },
}));
```

**症状**：`Cannot find module '@/lib/remocn/glide'`。

### 坑 3 · 多数组件的时长**不在源码里**

只有 **94 个**组件导出 `*_DURATION` 常量；其余用 `useVideoConfig()` 自适应时长。
- 时长数据在 `docs/index.json` 的 `durationFrames`
- 那个值是**原作者意图的长度**，不是硬约束 —— 想改直接改 `durationInFrames`

### 坑 4 · 导出名不能盲信

```
caret-swap:   export function caretSwapLength   ← 工具函数
              export function CaretSwap         ← 真正的组件
```

有的组件第一个导出是工具函数或 context。只认 **PascalCase**。

### 坑 5 · 503 条要 `@remotion/google-fonts`

```
remotion                     779 条
@remotion/google-fonts       503 条   ← 字体从包内加载，不联网
@remotion/transitions         42 条
@remotion/captions            32 条
@paper-design/shaders-react   19 条
```

由 registry 的 `dependencies` 声明，`shadcn add` 会自动装。前提是坑 1 已解决。

### 坑 6 · `gsh` 是 WebGPU 着色器引擎

134 个条目依赖 `@ml/gsh`（**67 个文件**）。它跑 WebGPU，无 WebGPU 时有 `fallback.ts` 兜底，但视觉会降级。
- 渲染机没有 GPU 时，效果可能与预览不一致
- 只要确定性 2D 的片子，优先选不带 `gsh` 的条目（看 `registryDependencies`）

### 坑 7 · `@ml` 是 shadcn CLI 3.0+ 特性

用 `npx shadcn@latest`，别用本地全局的旧版。

---

## 选型的三条硬规矩

- **先定节拍位，再选题材。** 一条片子只需要 1–2 个"钩子"，铺 5 个就成了噪音。
- **`avoidFor` 说了"不是"，就换。** 那是人工判断过的近邻误用，不是免责声明。
- **同品类互斥的一次只用一种。** 比如 `type-assembly-moves` 和 `type-entrance-moves` 都是标题入场，同一支片里二选一。

## 边界

- **只做 Remotion 原生路线**。要 30 秒数据类模板片（不问问题、直接出片）用 `quick-video`
- shotcraft 的 125 条也在 registry 里（`shot-` 前缀），装进去的目录是 `src/components/shotcraft/`
- 不生成音乐；配乐可借用 `quick-video` 那套工具，但不在本 skill 范围内

## 许可

- `remocn` 条目：MIT
- `video-shotcraft` 条目（含 `shot-` 前缀）：Apache-2.0，保留 `NOTICE`
- 商用前逐条确认；本仓库是快照分发，不保证与上游实时一致