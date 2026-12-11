---
name: motion-library
description: 从 950 条 Remocn / video-shotcraft 动效里按意图挑选，装进 Remotion 工程并渲出成片。按中文语义检索（"数字滚动""开场用的 Shader""5 秒内的转场"），给出候选、时长、适用/不适用与安装命令，再自动接成 Composition。用于"用动效素材库做一条片子""把某个动效接进 Remotion""找一条合适的片头/转场/数据动画"。不用于数据类模板片（用 quick-video）、不用于实拍剪辑、不用于 TTS 口播片（用 oneclick-video）。
---

# Motion Library · 选型、安装、接线、出片

**这个 skill 解决的是「装了之后怎么办」。**
`npx shadcn add @ml/x` 只把源码放到你项目里，不会自动变成能渲染的片子 —— 缺口在**接线**。

## 四个命令，一条路走完

```bash
S=~/.dsh/skills/motion-library     # 或 <repo>/skill

# 1. 选：中文说需求，给候选 + 时长 + 不适用提示 + 安装命令
node $S/scripts/pick.mjs "数字滚动 计数器" --max-seconds 5

# 2. 建工程 + 装组件 + 自动接线（一次搞定，含依赖版本对齐）
bash $S/scripts/scaffold.sh ./my-video --install confetti,a-to-z --fps 30

# 3. 预览（浏览器里逐帧看）
cd my-video && npm run studio

# 4. 出片
cd my-video && npx remotion render src/index.ts AToZ out/video.mp4
```

`scaffold.sh` 已经内置了选型之外的**全部接线**，所以只要两步（建工程、出片）。

## pick.mjs

```bash
node scripts/pick.mjs "急推 镜头"                     # 中文语义
node scripts/pick.mjs --narrative data --max-seconds 5 # 结构化：数据类、5 秒内
node scripts/pick.mjs "开场" --form shaders --limit 4   # 交叉：开场类里的 Shader
node scripts/pick.mjs "转场" --json                    # 给脚本/agent 用
```

输出每一条都带：

| 字段 | 为什么重要 |
|---|---|
| 时长（秒 + 帧，30fps 口径） | 排时间轴要算帧 |
| 叙事角色 / 技术形态 | 两个正交维度，可交叉筛 |
| **不适用 → 换谁** | 这是选型不踩坑的关键，别忽略 |
| 安装命令 | 直接复制 |

**中文能直接搜**：库里的描述是英文，内置了「中文意图 → 英文术语」同义词层（数字滚动 → counter/roll/wheel，急推 → crash/zoom/snap…）。

## scaffold.sh

```bash
bash scripts/scaffold.sh <目录> [--install slug1,slug2] [--fps 30]
```

它做的五件事：

1. 写工程骨架（`package.json` / `tsconfig` / `components.json` / `remotion.config.ts`）
2. **`react` 与 `react-dom` 锁同一版本** ← 见下方坑 1
3. `npm install`
4. `npx shadcn add @ml/...` 装组件（依赖自动递归，基座包一起进来）
5. `wire.mjs` 生成 `Root.tsx` 的 `<Composition>`

## wire.mjs（接线核心）

装完组件只是拿到零件，`wire.mjs` 把它们接成能渲染的 Composition：

- **组件导出名**：不盲信第一个 `export`（有的组件先导出工具函数）
- **时长**：源码里的 `*_DURATION` → 没有就读 `docs/index.json` 的 `durationFrames`
- **fps 换算**：库是 30fps 口径，工程 fps 不同时按比例换算

重装组件后重跑一次即可，不要手改 `Root.tsx`。

---

## 六个接线坑（都是真的踩过的）

### 坑 1 · npm ERESOLVE：`react` 与 `react-dom` 版本不一致

```
npm error Could not resolve dependency:
npm error peer react@"^19.3.1" from react-dom@19.3.1
```

**成因**：项目里有 `react@18` 但没有 `react-dom`，shadcn 装 `remotion`/`@remotion/google-fonts` 时 npm 顺手把 `react-dom` 拉成最新版（19），与 18 冲突。

**修**：两者**必须同一版本范围**。`scaffold.sh` 已预置 `^18.3.1` / `^18.3.1`。
手工修：`npm i react@18 react-dom@18`。
不要用 `--legacy-peer-deps` 糊过去，会装出坏的依赖树。

### 坑 2 · Remotion 打包器**不读** tsconfig 的 paths

`@/...` 别名在 tsconfig 里配了也没用，Remotion 用自己的 webpack。必须在 `remotion.config.ts` 再配一遍：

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

只有 **94 个**组件导出了 `*_DURATION` 常量；其余用 `useVideoConfig()` 自适应时长。

- 时长数据在 `docs/index.json` 的 `durationFrames`
- `wire.mjs` 两者都读（源码常量优先）
- 那个值是**原作者意图的长度**，不是硬约束 —— 想改直接改 `durationInFrames`

### 坑 4 · 导出名不能盲信

有的组件第一个导出是工具函数或 context：

```
caret-swap:   export function caretSwapLength  ← 工具函数
              export function CaretSwap        ← 真正的组件
```

`wire.mjs` 只认 **PascalCase** 导出，并在多个候选中选与目录名最接近的。

### 坑 5 · 503 条要 `@remotion/google-fonts`

```
remotion                     779 条
@remotion/google-fonts       503 条   ← 字体从包内加载，不联网
@remotion/transitions         42 条
@remotion/captions            32 条
@paper-design/shaders-react   19 条
```

这些由 registry 的 `dependencies` 声明，`shadcn add` 会自动装。前提是坑 1 已解决。

### 坑 6 · `gsh` 是 WebGPU 着色器引擎

134 个条目依赖 `@ml/gsh`（**67 个文件**）。它跑 WebGPU，无 WebGPU 环境时有 `fallback.ts` 兜底，但视觉会降级。
- 渲染机没有 GPU 时，这些条目的效果可能和预览不一致
- 只需要确定性 2D 的片子，优先选不带 `gsh` 的条目（`config` 里看 `registryDependencies`）

## 选型建议

| 想做什么 | 怎么问 |
|---|---|
| 数据/成绩 | `--narrative data` 或 "数字滚动 计数器" |
| 开场/片头 | `--narrative opening` 或 "开场 品牌" |
| 转场 | `--narrative transition` 或 "转场 擦除" |
| 界面演示 | `--narrative ui-entrance` 或 "界面 卡片 入场" |
| 按技术找 | `--form shaders` / `--form typography` |
| 按时长卡 | `--max-seconds 5` |

**注意**：叙事角色在 remocn 侧是**推导值**（上游只给技术形态），有 19 条诚实标为未归类。
要精确用技术形态筛；要叙事角色优先用 shotcraft 的 125 条（原生标注）。

## 边界

- **只做 Remotion 原生路线**。要 30 秒数据类模板片（不问问题、直接出片）用 `quick-video`
- shotcraft 的 125 条也在 registry 里（名字带 `shot-` 前缀），但它们原名是 recipe + demo，
  装进去的目录是 `src/components/shotcraft/`
- 不生成音乐。`quick-video` 那套配乐工具可以借用，但不在本 skill 范围内