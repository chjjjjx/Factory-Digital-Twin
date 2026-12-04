# 工厂数字孪生模拟器 / Factory Digital Twin

基于 Vite 6 + React 18 + TypeScript 的产线变更决策与数字孪生演示。产线由纯 SVG 绘制，无外部图片依赖。

## 功能

- **发起产线和变更**：初始没有产线，从空工位表开始；支持增删/排序工位，调整节拍、效率、良率、缓存、日工时和整线节拍。第一次「确认保存 / 一键发起」生成第一条产线，后续提交追加版本。
- **仿真台**：版本胶片（历史只读 / 当前可运行），点历史版本进入左右对比滑杆；夜班/日间舞台、工位聚焦镜头、预警状态和 1x / 10x / 60x 履带联动。
- **变更对比**：参数原值 / 当前值左右对照、产线差异、A/B/C 推荐方案、成本对比、成本-天数曲线、敏感性。
- **决策报告**：A4 打印样式，可另存 PDF；报告页 AI 问答支持 OpenAI / DSH / 千问（OpenAI 兼容接口），API Key 仅保存在本机浏览器 localStorage。
- **清除设置**：恢复初始空白状态并清除 AI 接入配置。

## 开发

```bash
npm install
npm run dev
```

默认开发地址：<http://localhost:5173>

```bash
npm test        # Vitest，核心决策逻辑测试
npm run build   # tsc -b + vite build
npm run preview # 预览构建产物
```

## 可选后端

`src/server/index.ts` 是参数快照的 Express 服务（内存存储），默认端口 5174：

```bash
npm run server
```

Vite 已配置 `/api` 代理到 `http://localhost:5174`。

## 目录

```text
src/
  app/        页面、组件、样式与前端状态
  core/       决策成本、产线能力、仿真与测试
  server/     可选的参数快照 API
index.html
vite.config.ts
```

## 说明

- 仿真与版本历史保存在当前会话内存，刷新页面会恢复初始状态。
- AI 问答由浏览器直接请求所配置的接口；需要接口允许跨域，Key 只保存在本机 localStorage，不会写入仓库。
- `ux/`（UX 参考截图）和 `shots/`（调试/验收截图与录屏）属于本地资料，不纳入仓库。
