# Game Planner · Elden Ring

Game Planner turns your gear choices, quest goals, and preferred ending into a step-by-step checklist for a first playthrough of the Elden Ring base game.

[简体中文](README.md) · English · [Project status](#project-status) · [How a route is built](#how-a-route-is-built) · [Documentation](#documentation)

**v0.4.0 · Desktop Web** [Open the planner](https://realmonia.github.io/game-planner/) · [Download the offline ZIP](https://github.com/Realmonia/game-planner/releases/download/v0.4.0/game-planner-v0.4.0-desktop.zip)

Extract the ZIP and open `index.html` in desktop Chrome or Edge. Both options are free and require no account. The downloaded planner works offline. The planner interface and its goal keywords are in Simplified Chinese.

![Desktop route map and Starscourge Radahn details in the bundled showcase](docs/images/planner-desktop.png)

## Quick start

1. Click **完整示例** in the top bar to open the [bundled showcase](examples/showcase.json). To plan your own run, use **周目目标** (Journey Goals) and **添加目标** (Add Goals). You can also paste `拿月隐，完成菈妮支线，尽量少打 Boss 通关` to plan for Moonveil and Ranni’s quest while keeping the boss count down. Click **解析目标** to read the keywords, review the required goals and preferences, and click **生成路线** to generate the route.
2. Open **路线规划** (Route Planning) to inspect prerequisites and alternate entrances. Choose a fight to check gear and upgrade requirements. In **战斗试排**, drag fights to try a new order. Click **采用试排** to apply it. When you change goals, preview the new route before applying it.
3. Open **执行清单** (Checklist) and tick off steps by phase and visit as you play. Click **保存方案** to keep a named copy. Use **我的方案** (My Plans) to export JSON for backups or import a plan on another device.

If a route is already open, save a copy you want to keep. Then click **从零开始** (Start Fresh) in Journey Goals. Select your goals and use **预览改线** and **应用改线** to preview and apply the new route.

Try selecting Starscourge Radahn in the showcase to see how the fight unlocks Nokron. Open the Fire Giant’s battle details to raise Moonveil’s upgrade target and see which somber smithing stones the route still needs. A preference to avoid night fights or specific bosses can yield to a required prerequisite. Use the route node’s right-click **排除** command for a strict exclusion.

[Player guide in Chinese](docs/planner.md)

## Scope and privacy

- **Game coverage.** A fresh first playthrough of the base game, using data pack `base-7` for App 1.17.2 and Regulation 1.17.3. It covers all six endings and alternate entrances to Leyndell. The map shows relationships between areas. DLC, New Game Plus, and mobile browsers are outside this release’s supported scope. [Coverage](docs/p4/coverage.md) · [Game patch notes](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-patch-notes-version-1172)
- **Planning assumptions.** You enter starting gear and character stats yourself. Checklist ticks record your progress in the planner. Random drops and some consumables require manual confirmation. In-game saves stay with the game. [Rules and known gaps](docs/p4/data.md) · [Equipment and acquisition routes](docs/p4/acquisitions.md)
- **Local storage and transfers.** Routes are calculated in your browser. Drafts, named copies, and checklist progress are stored in that browser. The hosted page and local HTML keep independent records, with no cloud sync. Export a backup before clearing browser data, switching devices, or moving the HTML. JSON exports carry planning inputs such as the plan name and route. Checklist ticks, undo history, and pending fight-order trials are excluded. Fresh-start files in formats 1–5 can be imported. Exports use format 5. [Storage and compatibility](docs/p4/model.md)
- **Feedback.** Include the planner version, browser, steps to reproduce, and expected behavior if a prerequisite is missing, an item appears at the wrong point, or a route change breaks a plan. Attach a planner JSON export only if you’re comfortable sharing its contents. Keep game save files on your device. [Browse issues](https://github.com/Realmonia/game-planner/issues) · [Report an issue](https://github.com/Realmonia/game-planner/issues/new)

## Build from source

Use Node.js 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

- `npm run build` type-checks the source and generates `dist/index.html`, a standalone planner you can open directly in the browser. `dist/observe.html` is a separate offline observation tool.
- `npm test` covers planning rules, equipment, routes, saved plans, and release tooling. `npm run data:check` checks the bundled data and its references offline.
- `npm run audit:hardcodes` lists fixed branches for manual review. `npm run data:web` optionally compares the reference data against two pinned public sources. [Source verification](docs/p3/verification.md)
- After building, `npm run check:ui` runs offline desktop browser checks and saves screenshots to `.test-output/`. It uses Chrome by default. Set `TEST_CHANNEL=msedge` to use Edge. `npm run check:ui:mobile` adds optional narrow-screen and touch checks.

## Project status

**[v0.4.0](CHANGELOG.md) is the P4 desktop release.** The [changes in #3](https://github.com/Realmonia/game-planner/pull/3) are on `main` and await release. [Build from source](#build-from-source) to reorder any numbered step or restore an earlier set of checklist ticks without changing the route or gear.

The next milestone is to branch from any step, edit and reload two alternatives, and compare them without changing the original. The [roadmap](docs/roadmap.md) tracks acceptance criteria and remaining gaps.

| Stage | Status | What works or how to verify it |
| --- | --- | --- |
| [P0 Research and design](docs/roadmap.md#p0-出口) | Complete | [Scenarios](docs/p0/scenarios.md) reproduce conflicts between quests. The [reuse review](docs/p0/reuse.md) identifies what can be adapted. |
| [P1 World map](docs/p1-coverage.md) | Initial map in place | Inspect detours and one-way entrances. [Area reviews](docs/p4/coverage.md) track gaps. |
| [P1.5 Prerequisites](docs/progression.md) | First scenarios passed and integrated | [Tests](tests/progress.test.mjs) cover alternate ways into Altus and a reward deadline in Ranni’s quest. |
| [P2 Route planning](docs/roadmap.md#p2-status) | Released, with two additions pending release | Mix manual and generated steps and [round-trip plans](tests/journey-library.test.mjs). On `main`, [invalid moves are blocked](tests/step-editor-browser.mjs) and checklist ticks can be restored. |
| [P3 Gear and resources](docs/roadmap.md#p3-status) | Initial scope shipped, data checks ongoing | [Pre-fight checks](tests/loadout.test.mjs) flag missing stones and late pickups across weapons sharing an inventory. |
| [P3.9 Planner interface](docs/roadmap.md#p39) | Shipped on desktop | [Three views](tests/journey-browser.mjs) share one plan, with fights and supply runs on the same map. |
| [P4 Quests and endings](docs/roadmap.md#p4-status) | Released in v0.4.0 | [Review of six endings and 42 NPC groups](docs/p4/readiness.md) covers recoverable and missed outcomes. Some variants still need verification. |
| [P5 Branching and replanning](docs/roadmap.md#p5-status) | Not started as a phase | Parts of P5.1 and P5.2 are already available. [Copy plans and preview the first difference](src/PlanTools.tsx). Branch points and full comparisons are pending. P5.3 and P5.4, recording actual progress and replanning the remaining steps, have yet to start. |
| [P6 Interfaces, techniques and efficiency](docs/roadmap.md#p6-status) | Requires all of P5.1–P5.4 to pass | Verify the CLI, player skill and MCP against the web planner, in that order. [Optional mobile checks](tests/ui-profile.mjs) exist. Mobile support, special techniques and cost comparisons are pending. |
| [P7 Optional extensions](docs/roadmap.md#p7-status) | Subject to separate reviews | Assess DLC, detailed maps, optional save import and in-app models. Core planning must still work offline without a save file. |

## How a route is built

```mermaid
flowchart TD
  UI["Goals · Route · Checklist"] -->|Goals, gear and order| Plan["Find a route and check prerequisites"]
  Data["Bundled game rules and data"] --> Plan
  Plan --> Replay["Replay fights and pickups in order"]
  Replay -->|Route, gaps and deadlines| UI
  UI <-->|Draft and named plans| Local["Browser storage"]
  UI <-->|Import and export| File["Plan JSON"]
```

[All three views](src/journey/app.tsx) share a draft. The [solver](src/core/progression.ts) checks whether each step is possible. The [inventory replay](src/planning/ledger.ts) counts only gear available before a fight starts. Checklist ticks stay in the local draft. Another browser can rebuild the route from the exported plan.

## Documentation

```mermaid
flowchart LR
  Home["README"] --> Guide["Player guide"] --> Check["Examples and saves"]
  Home --> Road["Roadmap"] --> Release["Changelog and checks"]
  Home --> Tech["Architecture"] --> Rules["Model, coverage and tests"]
  Road --> PR["Contributing and PRs"]
  Tech --> PR
```

Most linked guides are in Simplified Chinese.

| Goal | Start here | Read next |
| --- | --- | --- |
| Check a release | [Roadmap](docs/roadmap.md) | [Changelog](CHANGELOG.md) → [Desktop release checks](docs/p4/readiness.md) |
| Follow a run | [Player guide](docs/planner.md) | [Equipment and supplies](docs/p3/equipment.md) → [Saving and transfers](docs/p4/model.md#数据存在哪里) |
| Understand the project | [Motivation](docs/motivation.md) | [Product scope](docs/product.md) → [Decisions](docs/decisions.md) |
| Check a route | [Architecture](docs/architecture.md) | [Rules and replay](docs/p4/model.md) → [Coverage and gaps](docs/p4/coverage.md) |
| Contribute | [Roadmap](docs/roadmap.md) | [Contributing](CONTRIBUTING.md) → [PR examples](docs/pr-examples.md) · [AI contributor guide](AGENTS.md) |

The project’s original code is [MIT-licensed](LICENSE). Map layouts, region symbols, and scenery are drawn for the project. Dependencies and location hints are documented with their sources and licenses. [Third-party notices](THIRD_PARTY_NOTICES.md)
