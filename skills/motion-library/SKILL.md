---
name: motion-library
description: "Pick and install a motion effect for a Remotion composition from a 950-effect library (remocn + video-shotcraft), chosen by what the film needs and what it is not. 动效素材库：按「适合什么/不适合什么」选型，一条命令装进项目。"
metadata:
  author: "kiddyt00"
  repository: "https://github.com/kiddyt00/motion-library"
  homepage: "https://remotion.shadouyou.cloud"
  version: "1.0.0"
---

# motion-library

950 条动效，每条都带「适合什么 / 不适合什么」。你的活是**选对一条，装进项目，放进时间轴**——不是从零写动画。

在线逛：<https://remotion.shadouyou.cloud> · 目录数据：<https://remotion.shadouyou.cloud/library.json>

## 它不是"再生一个动效"

先别手写。库里 825 条 remocn（MIT）+ 125 条 shotcraft（Apache-2.0）已经覆盖大部分镜头语言，
而且每条都标了**它会误用在哪**——那是这个库唯一比"自己写"值钱的地方。

## 三步

### 1. 查

```bash
curl -s https://remotion.shadouyou.cloud/library.json > /tmp/ml.json
```

每条的关键字段：

| 字段 | 怎么用 |
|---|---|
| `useFor` | 这片子缺什么就该找它 |
| `avoidFor` | **硬信号**：说"不是 X（换成 `y`）"时，直接换，别硬用 |
| `useTags` | 3 个短标签，中文检索最快 |
| `beat` | 钩子 / 铺垫 / 演示 / 过渡 / 收尾——先定节拍位，再选条 |
| `narrative` | 叙事角色（opening / typography / transition…） |
| `form` | 技术形态（Shaders / Numbers / Captions…） |

两个轴**正交**：先按 `beat` 或 `narrative` 缩到一类，再按 `form` 挑实现方式。
问"开场类里有哪些是 Shader 做的"是这套数据的设计目的。

配了 MCP 的话更好用（`search_effects` / `get_effect` / `plan_video`）：
`mcp-server/README.md`。

### 2. 装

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

### 3. 用

```tsx
import { MilestoneRoll } from "@/components/remocn/milestone-roll";

<Sequence from={45} durationInFrames={128}>
  <MilestoneRoll unit="renders" />
</Sequence>
```

装完源码归你，可直接改。**改就改本地文件，不要回头改 registry。**

## 三个会让你白忙的坑

1. **Remotion 不读 `tsconfig` 的路径别名**。`@/lib/...` 这种 import 要在 `remotion.config.ts` 里再配一遍 webpack alias，否则渲染时报 `Cannot find module`。
2. **`react-dom` 版本**。组件的 `dependencies` 含 `remotion`，CLI 会替你装；项目里 React 三件套版本不一致时 npm 会去装 `react-dom@19` 把树搞坏。装之前先对齐：`npm i react@18 react-dom@18`。
3. **`@ml` 是 shadcn CLI 3.0+ 特性**。用 `npx shadcn@latest`，别用本地全局的旧版。

## 选型的三条硬规矩

- **先定节拍位，再选题材。** 一条片子只需要 1–2 个"钩子"，铺 5 个就成了噪音。
- **`avoidFor` 说了"不是"，就换。** 那是人工判断过的近邻误用，不是免责声明。
- **同品类互斥的一次只用一种。** 比如 `type-assembly-moves` 和 `type-entrance-moves` 都是标题入场，同一支片里二选一。

## 许可

- `remocn` 条目：MIT
- `video-shotcraft` 条目（含 `shot-` 前缀）：Apache-2.0，保留 NOTICE
- 商用前逐条确认；本仓库是快照分发，不保证与上游实时一致