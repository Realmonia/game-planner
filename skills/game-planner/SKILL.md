---
name: game-planner
description: 用本项目的本地规划器回答《艾尔登法环》本体首周目路线问题。适用于查目标前置、物品获取、按必达和排除条件排路线、检查错过的支线，以及生成或复核网页方案。仅在用户希望查询或规划游戏内容时使用。
---

# 艾尔登法环周目规划

在当前工作树的仓库根目录用 Node.js 24 运行 `node scripts/planner.mjs`。从子目录操作时用 `git rev-parse --show-toplevel` 确认根目录。直接调用命令行即可，无需启用 MCP。只处理规划器的 JSON 方案，不把游戏存档当成方案。

## 把玩家的说法对应到目标

- 用 `search 菈妮` 或 `search 月隐 --kind item` 查编号和类型。用 `inspect capital` 查进王城的条件，用 `inspect 0020A760` 查物品。针对问路优先读取 `walkthrough`，没有时引用 `paths`，注明随机掉落或条件限制。
- `needs` 需要全部达成，`via` 可任选入口，`oneOf` 表示自动达成的结果，`count.min` 是从 `count.of` 至少完成的数量。不要把候选项全算成必打。
- 若返回 `SOURCE_REQUIRED`，不同拿法会改变前置或剧情。根据 `error.candidates` 说明代价，确认后将选定的途径编号作为 `--item` 的值。不要擅自选择提前击杀人物的路线。
- 结合需求区分进度目标和获得物品。遇到 `AMBIGUOUS` 或有多个支线结局时，列出影响选择的差别让玩家确认。地区不一定对应单个目标。查不到时换关键词，避免替玩家添加目标。

## 规划和交付

“拿夜与火之剑，走群星结局，尽量少打首领”可在核实编号后运行

```sh
node scripts/planner.mjs plan --must endStars --item 0020A760 --few-bosses
```

必达用 `--must`，装备物品用 `--item`，尽量完成用 `--wish`，禁止经过用 `--exclude`，尽量避开用 `--avoid`。多项重复选项。参数按独立值传入，复杂需求可用 `plan --input -` 传 UTF-8 JSON。不要把用户原话拼进可执行命令。输入格式见 `node scripts/planner.mjs --help`。

先检查 `ok`。若 `UNREACHABLE` 或 `CONFLICT`，指出冲突和可以改变的条件，保留原要求，另算的备选方案要标明放宽了哪条。成功时简述关键顺序和首领数量，按问题说明 `summary` 中的 `missedWishes`、`notAvoided`、`resources`、`battleIssues` 和待确认的 `steps[].pending`。用 `deadlines` 说明哪些行动应在某一步之前完成，区分路线风险和实际游戏进度。

需要交付文件时给规划命令加 `--out 新周目.json`，用 `node scripts/planner.mjs validate 新周目.json` 核验后给出文件位置和「我的方案 → 导入 JSON」入口。文件只含 `plan` 对象，已有文件换名保留。只问走法时直接回答，无需落盘。
