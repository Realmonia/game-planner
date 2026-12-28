# 让命令行和 AI 助手使用同一个规划器

命令行和助手共用网页里的《艾尔登法环》本体首周目规则。助手把一句话分成目标和限制，规划器查资料、安排顺序、检查前置。可以单独用命令行，也可以让当前项目中的 Codex 调用命令行。其他兼容客户端可选用本机 MCP 服务。

## 先跑一条路线

使用 Node.js 24 的最新维护版本。在包含 `package.json` 的项目根目录执行下列命令。命令行可以单独离线运行，不需要启动网页、读取存档或配置模型。

```sh
node scripts/planner.mjs search 菈妮
node scripts/planner.mjs inspect 夜与火之剑 --kind item
node scripts/planner.mjs inspect capital
node scripts/planner.mjs plan --must 群星结局 --item 夜与火之剑 --exclude godrick --few-bosses --name 群星路线 --out 群星路线.json
node scripts/planner.mjs validate 群星路线.json
```

打开网页「我的方案 → 导入 JSON」，选择 `群星路线.json`。预览并确认后可查看执行清单。若网页有未保存的草稿，先另存原方案。指定的输出文件已存在时会报错，改用新文件名即可。省略 `--out` 仅在终端返回结果。

<details>
<summary>查看这条路线的三张实测截图（桌面 Chrome，1366 × 768，断网）</summary>

1. 导入预览列出 38 步进度。核对群星时代、夜与火之剑和排除葛瑞克，再确认载入。

![群星路线导入预览](images/planner-import.png)

2. 执行清单还包括取剑，合计 39 项。第一项是卡利亚城寨的宝箱。

![执行清单第一项是夜与火之剑](images/planner-checklist.png)

3. 展开「双卢恩进入王城」，核对两枚大卢恩来自满月女王和碎星拉塔恩。

![跳过葛瑞克后进入王城的条件](images/planner-capital.png)

</details>

## 让 Codex 按需调用命令行

项目的 [Skill 使用说明](../skills/game-planner/SKILL.md)告诉助手如何查编号、区分硬限制和偏好、处理同名条目以及交付文件。它不要求注册 MCP。新检出的项目可按[项目级 Skill 目录约定](https://developers.openai.com/codex/skills/)安装。在 PowerShell 中从项目根目录运行一次。

```powershell
New-Item -ItemType Directory -Path .agents/skills -Force | Out-Null
if (Test-Path -LiteralPath .agents/skills/game-planner) { throw '已有同名 Skill，请先核对内容。' }
Copy-Item -LiteralPath skills/game-planner -Destination .agents/skills/game-planner -Recurse
```

在这个项目目录或子目录中新开 Codex 会话，可以直接试一句话。

> 用 $game-planner 规划拿夜与火之剑、走群星结局的路线。尽量少打首领，告诉我哪些支线要提前做，并导出网页能打开的文件。

本地启用的副本在 `.agents/skills/game-planner`，仅对该工作树生效。更新仓库后可与 `skills/game-planner` 对照更新。要停用时把本地副本移出 `.agents/skills`。无需改用户级配置。

## 查询与规划参数

`search` 支持编号、中文关键词、英文物品名、地区和部分常用别名。可选 `--kind goal` 查进度目标、`--kind item` 查物品。结果含总数和候选，默认前 10 条，`--limit` 取 1 到 30。遇到同名目标如「米莉森支线」时，用候选的编号继续查询。地区可能对应多条路线。

`inspect` 接受完整名称、明确的别名或编号，支持 `--kind`。进度详情里 `needs` 是必要条件，`via` 是可选入口，`oneOf` 表示任一项达成即满足，`count.min` 是从 `count.of` 至少达成的数量。`before` 表示需赶在何时之前，`closes` 列出直接受此步影响的行动，`excludes` 表示已知互斥。装备详情的 `paths` 每项各有获取方式、前置和战斗，已有分步指引放在 `walkthrough`。

| 规划意图 | 命令行参数 | JSON 字段 |
| --- | --- | --- |
| 必须完成 | `--must` | `must` |
| 尽量完成 | `--wish` | `wish` |
| 禁止安排 | `--exclude` | `exclude` |
| 尽量避开，必要时仍可安排 | `--avoid` | `avoid` |
| 想获得的装备或物品 | `--item` | `items` |
| 尽量少打首领 | `--few-bosses` | `fewBosses`，布尔值 |
| 方案名称 | `--name` | `name`，最多 64 个字符 |

前五项可重复指定，各自最多 20 个。名称或编号为非空字符串，最多 100 个字符。至少有一个必达目标或物品。用 `plan --input 需求.json` 也可传入下面的参数，此时只能再加 `--out`。

```json
{
  "name": "群星路线",
  "must": ["endStars"],
  "items": ["0020A760"],
  "avoid": ["godrick"],
  "fewBosses": true
}
```

`plan --input -` 与 `validate -` 接受标准输入。输入文件和标准输入使用 UTF-8，最多 64,000 字节。`validate` 复用网页的版本检查、载入和路线回放，只接受可载入的方案，无法解析游戏存档。

## 读取结果

命令行在标准输出写一行 JSON。成功时 `ok` 为真，生成结果的 `plan` 是网页文件内容，`summary` 是按该文件重新载入的结果。不同次生成的文件标识可能不同。对照顺序时看 `summary.steps`，其中包括物品拾取。单独取一件物品时 `progressSteps` 可以是零。

`missedWishes` 是没能满足的心愿，`notAvoided` 是未绕开的目标，`deadlines` 列出哪些支线要在某一步之前处理。`resources`、`battleIssues` 和 `steps[].pending` 提醒核对材料、战前条件和待确认来源。通过校验只说明网页可以载入和回放，不保证随机掉落或玩家已取得物品。

失败时检查 `error.code` 和 `error.message`。退出码 1 表示请求或路线问题，2 表示命令行用法、文件或 JSON 读取等问题。成功退出码为 0。

| 常见错误 | 建议 |
| --- | --- |
| `AMBIGUOUS`、`NOT_FOUND` | 查看 `error.candidates`，确认编号或换关键词 |
| `SOURCE_REQUIRED` | 同一物品有不同前置。用 `inspect 长牙` 查看区别，把选定的 `paths[].id` 交给 `--item` 或 `items`。若必达目标已唯一指明途径，会自动采用该途径 |
| `CONFLICT` | 核对同一目标是否同时出现在两类要求中 |
| `UNREACHABLE` | 按提示核对硬限制。例如必打葛瑞克却排除恶兆妖鬼时，原条件无法同时成立 |
| `INVALID_INPUT`、`INVALID_PLAN` | 核对参数，或提供网页实际导出的方案对象 |
| `OUTPUT_EXISTS` | 换用新文件名，不覆盖原文件 |

## 三条文字指引的依据

下列路线按公开图文资料整理成[四步说明](../src/games/elden-ring/walkthroughs.ts)，尚未在游戏中逐段复走。只提供地点名称与动作，不包含游戏图像或存档数据。

- **城寨下部 → 夜与火之剑**　[游侠网的城寨图文攻略](https://gl.ali213.net/html/2022-5/837567.html)、[PowerPyx 的卡利亚城寨攻略](https://www.powerpyx.com/elden-ring-caria-manor-walkthrough/)、[Prima Games 的取剑说明](https://primagames.com/tips/how-to-get-the-sword-of-night-and-flame-in-elden-ring)。
- **法洛斯要塞 → 拉达冈的糜烂烙印**　[GosuNoob 的要塞路线](https://www.gosunoob.com/elden-ring/radagons-soreseal-location/)、[游民星空的护符图解](https://www.gamersky.com/handbook/202205/1483313_21.shtml)、[Neoseeker 的龙墓攻略](https://www.neoseeker.com/elden-ring/walkthrough/Southern_Greyolls_Dragonbarrow)。
- **艾奥尼亚沼泽岸边 → 陨石杖**　[Cultured Vultures 的沿崖走法](https://culturedvultures.com/ELDEN-RING-HOW-TO-OBTAIN-THE-METEORITE-STAFF/)、[GameSkinny 的石屋说明](https://www.gameskinny.com/tips/elden-ring-where-to-find-the-meteorite-staff-location/)、[Gameranx 的两处拾取点说明](https://gameranx.com/features/id/303283/article/elden-ring-how-to-get-the-meteorite-staff-at-level-1-s-scaling-int-guide/)。

## 可选的本机 MCP 服务

MCP 是让兼容助手发现并调用工具的协议。服务使用[标准输入输出](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)，由客户端启动，不监听网络端口。依赖单独锁在 `extras/mcp`，不会打进网页。首次安装依赖需要可用的 npm 源或本机缓存。

```sh
npm ci --prefix extras/mcp --ignore-scripts
npm run test:mcp
```

在支持本地进程的客户端里将命令设为 `node`，参数仅填 `extras/mcp/server.mjs` 的绝对路径。以下是常见的 JSON 配置写法，按客户端实际格式调整，替换示例路径。直接运行服务会等待客户端请求。避免使用带启动横幅的命令污染标准输出。

```json
{
  "mcpServers": {
    "game-planner": {
      "command": "node",
      "args": ["/path/to/game-planner/extras/mcp/server.mjs"]
    }
  }
}
```

| 工具 | 参数示例 |
| --- | --- |
| `planner_search` | `{"query":"月隐","kind":"item","limit":5}` |
| `planner_inspect` | `{"query":"capital","kind":"goal"}` |
| `planner_plan` | `{"must":["endStars"],"items":["0020A760"]}` |
| `planner_validate` | 把生成结果的 `plan` 对象作为同名参数传入 |

服务只接收参数和方案内容，不接收本地文件路径，不写入文件。工具返回结构化数据和兼容文本。出错时检查 `isError` 和错误说明，业务错误还有 `error.code`。第三方客户端或模型可能读取你提交的参数和工具结果，按需提供方案内容。

[客户端检查](../extras/mcp/server.test.mjs)启动真实服务并与命令行核对同一案例。[网页检查](../tests/planner-browser.mjs)在断网浏览器逐阶段读取执行清单，重新导出后再通过命令行校验。
