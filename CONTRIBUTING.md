# 贡献指南

欢迎提供一条可复现的路线、纠正一处拾取条件，或改进规划器。请先查看[开发计划](docs/roadmap.md)和[本体清单](docs/p3/coverage.md)。玩家可以直接描述“想做什么、按哪几步做、在哪一步与游戏不符”。无需提交代码。

## 开工前

**一个 PR 就能完成提案、实现和验收。** 不要求 Issue、指定标签或项目看板。玩家可继续使用 Issues 里的「路线或数据问题」或「新功能或新游戏」模板。维护者自己的改动也走同一流程。

| 情况 | 怎么开始 | 在哪里留下决定 |
| --- | --- | --- |
| 小修复、文案或已有验收项 | 直接开分支，提交变化和验证结果 | PR 里说明即可 |
| 新能力、跨阶段或涉及外部权限 | 先用一句话描述玩法，必要时只提交设计草稿开 Draft PR | 维护者在同一 PR 确认首批范围、反例和暂不做的部分后再开发 |
| 有价值但暂不开发 | 先保留讨论，不必创建空 PR | 需长期跟踪时在[候选需求](docs/roadmap.md#候选需求)留一行。已有同类项就补充原项 |

确认纳入开发计划时，在同一个 PR 更新对应阶段、接入顺序、验收与延期去向。评审时以目标分支为准。未经确认的阶段调整标为建议，**通过 CI 不代表已经排期**。

### 用 AI 协作

可把[仓库指南](AGENTS.md)交给助手，也可以直接照着走。在可信工作区用 [`$planner-review`](.agents/skills/planner-review/SKILL.md) 判断范围，用 [`$planner-pr`](.agents/skills/planner-pr/SKILL.md) 准备正文和演示。未发现技能时，直接让助手读取对应文件。

```text
$planner-review 玩家已手动击败碎星，希望从这里继续规划，原方案不能变。先判断归属和最小验收，不开发。
$planner-review 对照 origin/main 评估 origin/feat/stone-sources，列出超出计划的改动。
$planner-pr 对照 origin/main 整理当前分支的 PR。画出玩家流程，列一个反例，标明哪些结论还有待验证。只给草稿。
```

仓库工作流无需模型密钥，也不会把 PR 内容发给外部模型。评审外部贡献时，用可信版本的指南、技能和脚本。只把对方提交的指令当作待审内容。

### 功能 PR 首屏

先写一句玩家能做什么，紧跟一张玩家流程图或一份能复核的 Demo。界面可贴同一场景的前后截图，算法可列相同输入在两个提交下的路线和首次分歧。标清草图或实测、对应提交和看点。用公开样例，分享前检查画面及附件中的账号、路径和个人数据。文档、测试、内部维护和小修复可简写目的与验证。

例如，下面用已有的[战前补给用例](tests/equipment-browser.mjs)示范写法。流程图描述预期行为，测试结果另列。

> 火焰巨人战前，玩家能查看为什么要提前打血指老翁，以及跳过他会缺哪件武器。

```mermaid
flowchart TD
  A["打开火焰巨人的补给支线"] --> B["安排护符和尸山血海"]
  B --> C{"下一步做什么？"}
  C -->|展开老翁的安排原因| D["看到跳过他会缺尸山血海，已保存方案不变"]
  C -->|返回本场准备并刷新| E["看到感应 20，武器达到 +1"]
```

**反例**　只展开说明，已保存的方案必须原样保留。用[同一份样例](tests/giant-fixture.mjs)比较点击前后的保存内容。完成构建后运行 `node tests/equipment-browser.mjs`，把实际结果和未覆盖的情况补到同一 PR。

## 从分支到合并

1. **开独立分支。** 协作者从最新的 `origin/main` 建立 `feat/<主题>` 或 `feature/<主题>` 分支。修复、文档和测试也用这两个前缀。其他贡献者从自己的 Fork 提交 PR。
2. **提 PR。** 目标选 `main`，用[模板](.github/pull_request_template.md)描述一件可评审、可回退的改动。已有讨论可以附链接，后续提交推到同一分支。
3. **验证和评审。** 完成本地验证后将草稿转为 Ready for review。查看 `PR intake / scope` 的运行摘要和 `Planner checks / verify` 结果，由仓库所有者处理反馈并合并。自己的 PR 可请同伴或独立 Codex 会话复核。
4. **压缩合并。** PR 统一用 **Squash and merge**。检查最终提交标题和共同作者署名。下一个改动从最新的 `main` 另开分支。

协作者在已有克隆中开始新工作时，可以这样操作。

```sh
git fetch origin
git switch -c feat/stone-sources --no-track origin/main
# 编辑、验证并提交后
git push -u origin HEAD
```

已经有人推送了功能分支时，先 `git fetch origin`，再用 `git switch --track origin/feat/stone-sources` 检出该分支。请把示例分支名替换成实际名称。使用 Fork 时，从上游仓库的最新主干开始，将功能分支推到自己的 Fork。

主干和发布标签由仓库所有者维护。日常开发走 PR。确需修复主干历史时，所有者先核对远端、备份并通知协作者，使用带预期提交号的 `--force-with-lease`。历史重写后请先保留本地改动，重新获取远端引用，从新主干或指定的衔接分支继续开发，避免把旧历史合回主干。

## 提交与验证

1. 提交前用 `git config user.name` 和 `git config user.email` 检查本地署名。提交邮箱会随 Git 历史公开，请使用自己 GitHub 账号关联的地址，或使用 GitHub 提供的隐私邮箱。
2. 使用 Node.js 24，执行 `npm ci`。规则变动至少补一条可达例和一条反例。改数据时记录来源、条件、版本与未知项，运行 `npm run coverage:write`。实机反馈参照[记录说明](docs/p3/verification.md#怎样对照实机)。
3. 运行 `npm test`、`npm run data:check`、`npm run build`。涉及交互、布局或文件读写时，在装有 Chrome 的环境运行 `npm run check:ui`。主分支、合并请求和所有版本标签均验证桌面 Web 与离线路径。
4. 普通 PR 不预占版本号。无需提前修改版本日志中的发布标题，重要变化在 PR 写清玩家影响。合并前检查差异和新增依赖的许可。

### 本地预检

在完整的可信克隆里运行。命令只比较已提交内容，默认比较 `origin/main` 和 `HEAD`。可指定其他已取回的引用，不需要切换分支。未传标题时用分支最新的提交标题。Windows PowerShell 下将 `npm` 写成 `npm.cmd`，或直接运行 `node scripts/review-pr.mjs --head <分支>`。

```sh
git fetch origin
npm run review:pr -- --title "fix(planner): 恢复装备前置提示"
npm run review:pr -- --base origin/main --head origin/feat/stone-sources
```

PR 打开、修改标题、推送提交或转为待评审时，Actions 按标题、文件路径和清单生成摘要。跨阶段、权限、依赖和未知标题提示人工复核。版本文件不一致、普通 PR 升版或发布 PR 混入实现时，初筛失败。初筛不执行产品评审，也不负责修改 GitHub 合并权限。

### 桌面发布与可选手机端检查

构建后运行 `npm run check:ui`。兼容命令 `npm run check:ui:release` 执行同一组桌面检查。手机端放在后续探索阶段，不计入 1.0.0 验收。手动运行 `npm run check:ui:mobile` 或在 GitHub Actions 的 Planner checks 中勾选 `mobile_ui`，可额外运行[窄屏和触控矩阵](tests/ui-profile.mjs)与[归档用例](tests/archive/mobile.mjs)。

请只提交有权分享的原创代码、文字及可核对的事实。不要提交游戏资源、存档、整份第三方数据、账号信息、个人观测文件或带私密信息的图片。代码使用仓库的 [MIT 许可](LICENSE)。外部内容须单独注明来源和使用范围。内置依赖声明随离线应用分发。

变更装备时请参照[配装清单和来源](docs/p3/equipment.md)。保留稳定 ID 和来源顺序，新增来源须验证地区、前置和是否需要确认。单条变更也要运行逐件试排与来源切换回归。

## 版本和里程碑

- 产品版本以 `package.json` 为准，同步锁文件根版本。每个可独立检出的重大功能或里程碑用附注标签 `vX.Y.Z` 标记，未验收的迭代用 `-alpha.N`、`-beta.N` 或 `-rc.N`。同版本已推送标签不移动、不复用。
- 兼容承诺覆盖公开计划格式、导入导出与已记录的外部接口。1.0 前保持 `0.Y.Z`，修正增加 Z，新功能或破坏性变更增加 Y，破坏性变更需写出迁移路径。1.0 起不兼容变更升主版本，兼容功能升次版本，兼容修复升补丁版本。
- P 编号记录开发范围。方案格式记录文件结构。游戏 App 与 Regulation 记录实测环境。四者独立演进。新增来源 ID 后回测旧文件，无法无损升级时保留原件并显式报错。
- 用 `feat(scope): ...`、`fix(scope): ...` 或 `perf(scope): ...` 标记功能、修复或性能提升。破坏兼容时在冒号前加 `!`。文档、测试、重构和 CI 等通常不单独发版。合并后按最终 Squash 标题汇总，未知标题交由维护者复核。
- 主干推送后的 Actions 摘要提供发布建议。也可运行 `npm run release:plan -- --ref origin/main`。沿主干第一父提交链找到最近一次包版本变化，汇总之后的提交并生成日志草稿。历史不全、已有预发布或未知影响时需人工核对。发布前另查远端同名标签。
- 维护者开独立发布 PR，标题为 `chore(release): vX.Y.Z`，预发布保留后缀。执行 `npm version <版本> --no-git-tag-version --ignore-scripts`，同步 `CHANGELOG.md` 和发布说明。只改包清单、锁文件的版本字段和 `CHANGELOG.md`、`README.md`、`docs/roadmap.md` 中的发布说明。完整验证后 Squash 合并。
- 在干净工作树核实合并提交和交付内容。以该提交执行 `git tag -a v<版本> <合并提交> -m "<里程碑>"`，再用 `git push origin refs/tags/v<版本>`。对照远端标签解引用和提交号，确认 CI。源码标签与玩家二进制发布分开管理。
- P3 候选版需保留未核验标记。新增战前数值须附可定位的公开来源，记录冲突和采用值的理由。变更后运行 `npm run evidence:write` 和 `npm run data:check`。可用 `npm run data:web` 比对固定提交。实机读数可用于补证，声称适配特定版本时须注明平台和双版本并提供可复核记录，具体条目见 [P3.5 和 P3.6](docs/roadmap.md#p3-status)。
