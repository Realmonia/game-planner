# 行程体验版

本地构建产物为 `offline/index.html` · [方案与试用步骤](../../docs/workflow-options.md#行程体验版)

首次打开从空白目标开始。有旧周目时，可回「周目目标」编辑或点「从零开始」。解析和推导在本机完成，当前支持 44 个进度目标。更改目标先预览差异，应用后保留兼容的手选入口、顺序、战前配置与执行勾选。

在项目根目录使用现有的 Node.js、TypeScript、Vite 与 Playwright 依赖。构建只写此原型的 `offline/`，不更新正式版 `dist/`。

```sh
node node_modules/typescript/bin/tsc -p prototypes/journey
node node_modules/vite/bin/vite.js build prototypes/journey --config vite.config.ts --outDir offline
node --test tests/journey-goals.test.mjs
node prototypes/journey/check-goals.mjs
node prototypes/journey/check.mjs
```

浏览器检查要求本机 Chrome，设置 `TEST_CHANNEL=msedge` 可使用 Edge。检查在独立离线浏览器上下文内运行，截图写入 `.test-output/journey/`。体验版使用独立的 `gp.journey.g6.review.1` 本机存储键，切换浏览器或移动文件后可能无法读取原有草稿。
