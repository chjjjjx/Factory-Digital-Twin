# 工厂数字孪生模拟器 / Factory Digital Twin

产线变更决策 + 数字孪生演示。Vite 6 + React 18 + TypeScript（strict），3D 用 three / React Three Fiber，核心计算与前端解耦。

## 快速开始

```bash
npm install
npm run dev          # 默认 http://localhost:5173
npm test             # Vitest，核心计算用例
npm run build        # tsc -b + vite build
npm run preview      # 预览 dist
```

本机当前开发地址：<http://localhost:5199>（`npm run dev -- --port 5199`）。构建产物预览默认 4173。

可选后端（参数快照，内存存储，端口 5174）：

```bash
npm run server       # tsx src/server/index.ts
npm run dev:all      # 前端 + 后端一起起
```

Vite 已把 `/api` 代理到 `http://localhost:5174`。

## 四个页面

1. **发起产线和变更**：初始没有产线（`emptyInput` 保留示例参数、工位清空）。可增删/排序工位，改节拍、效率、良率、缓存、日工时，按整线节拍系数批量缩放，改设备型号，保存草稿或一键发起。
2. **仿真台**：当前版本可运行，历史版本只读；3D 产线、物料流动、缓存、瓶颈、预警；1x / 10x / 60x 倍速只影响推进频率，不改变物理结果。
3. **变更对比**：发起页基准（`compareBase`）与当前参数的左右对照、产线差异、A/B/C 方案成本、成本-天数曲线、敏感性、盈亏平衡点。
4. **决策报告**：A4 打印样式，可另存 PDF；报告 AI 问答支持 OpenAI / DSH / 千问等 OpenAI 兼容接口。

## 版本与状态

- 第一次「确认保存 / 一键发起」（至少 1 道工序）生成基准产线「原始产线」，同时把当前参数记为对照基准。
- 之后每次参数有变化再保存，追加一条完整快照「版本 N」；内容相同不重复追加。
- 版本历史、仿真、对照基准都保存在当前会话内存；刷新页面回到初始空白状态。「清除设置」会清空产线、版本、基准和 AI 配置。
- AI Key 只写在浏览器 `localStorage` 的 `report-ai-config`，不写入仓库。

## 文件说明

```text
src/
  main.tsx                    React 入口
  app/
    App.tsx                   顶层状态、四个 Tab、版本快照、清除设置、空状态
    styles.css                全局样式、3D 全屏布局、HUD、打印样式
    components/
      Factory3D.tsx           3D 仿真台：产线、设备、物料、标签、HUD
      ParamDrawer.tsx         工位参数抽屉、设备库、型号可改、增删/排序
      ProductionLine.tsx      旧版 2D SVG 产线视图与 beltVisualRate（保留）
      CapacityCard.tsx        仿真台产能负荷卡
      CostCurve.tsx           成本-天数曲线
      ReportAi.tsx            报告页 AI 问答
      Icons.tsx               SVG 图标集（含车/铣/磨/齿）
    lib/
      sampleData.ts           设备库（10 台齿轮设备）、makeNode、示例输入
      useSim.ts               requestAnimationFrame 仿真 hook、倍速、重置
      metrics.ts              展示用派生指标：节拍、良率、OEE、日产能、负荷
      format.ts               数字/日期/百分比格式化
    pages/
      BuildPage.tsx           仿真台页面：3D + 侧卡 + 操作条
      DecisionPage.tsx        发起页 / 变更对比页（含产线编辑、A/B/C 成本）
      ReportPage.tsx          A4 决策报告
  core/
    types.ts                  数据契约（产线、工位、物料、订单、变更、仿真、决策）
    capacity.ts               瓶颈、日产能、整线良率
    cost.ts                   A/B/C 成本、推荐方案、敏感性、盈亏平衡
    simulate.ts               确定性仿真状态推进
    index.ts                  核心导出
    __tests__/
      baseline.test.ts        手算基准对账（三工序 / 2000 件旧料）
      idempotent.test.ts      幂等与不变量
  server/index.ts             可选 Express 快照服务：POST/GET /api/snapshot
index.html                    页面入口
vite.config.ts                Vite 配置、/api 代理、Vitest 配置
tsconfig.json                 TS strict
```

## 设备库（齿轮加工）

`src/app/lib/sampleData.ts` 的 `MACHINE_LIBRARY` 内置 10 台设备，新增工位时带默认节拍/效率/良率/缓存，型号可在抽屉和发起页直接改：

| 设备 | 型号 | 功能 |
| --- | --- | --- |
| 普通车床 | 沈阳 CW6140 | 毛坯外圆、内孔、平面粗加工 |
| 数控车床 | 沈阳 CAK80 | 外圆、内孔、平面精加工 |
| 万能铣床 | X62W | 平面、沟槽、曲面、齿轮加工 |
| 平面磨床 | 杭机 M7140 | 表面平整度、光滑度 |
| 外圆磨床 | M1432 | 轴类外圆同心度、尺寸 |
| 内圆磨床 | MK250 | 内圆同心度、尺寸 |
| 立磨 | M7475B | 表面平行度、尺寸 |
| 滚齿机 | Y3180 / Y31200 | 齿轮成型加工 |
| 磨齿机 | 德国 Niles 2.5 | 齿轮高精度成型磨 |
| 齿轮检测仪 | 齿轮检查 | 齿轮精度及尺寸测量 |

示例输入 `sampleInput` 仍是通用 5 工位样例，用于初始参数、对比和报告；齿轮设备通过发起页/抽屉添加。

## 3D 仿真台

- 浅色开放产线，不再有封闭厂房盒子；地面、网格、传送带、设备、缓存、原料/成品门。
- 当前版本正常运行，历史版本按只读状态显示；产线运行时物料头尾连续，堵点靠近设备入口。
- 设备标签显示名称、型号、状态、缓存和瓶颈/预警；点击设备打开参数抽屉。
- 速度 1x / 10x / 60x 与传送带视觉联动，右上角有 TURBO 提示。
- 左右数据卡和底部操作条覆盖在 3D 上，3D 全屏铺满。

## 计算与测试

- 核心是纯函数：`capacity.ts`（产能/瓶颈）、`cost.ts`（A/B/C 与推荐）、`simulate.ts`（确定性推进）。
- `npm test` 运行 `src/core/__tests__`，覆盖手算基准和幂等；当前 10 项通过。
- 所有日期显式传 `asOfDate`，不读系统时钟。

## GitHub

<https://github.com/chjjjjx/Factory-Digital-Twin>（`main`）

## 说明与限制

- 前端没有持久化后端；版本和仿真在内存中，刷新即重置；快照服务是可选的内存版。
- 3D 设备是简化体块，不是按 PDF 逐台精细建模；设备名称/型号/功能已按设备表落地。
- `ux/`、`shots/` 是本地参考和验收截图，已加入 `.gitignore`，不进仓库。
- AI 问答由浏览器直接请求所配置接口，需要接口允许跨域。
