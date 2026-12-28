# Game Planner · Elden Ring

[简体中文](README.md) · English

Plan a first playthrough of Elden Ring around the gear, quest outcomes, and ending you want. See which fights and pickups come first, check what your build still needs before a boss, and follow the resulting checklist in-game.

**v0.4.0 · Desktop Web** [Open the planner](https://realmonia.github.io/game-planner/) · [Download the offline ZIP](https://github.com/Realmonia/game-planner/releases/download/v0.4.0/game-planner-v0.4.0-desktop.zip)

Extract the ZIP and open `index.html` in desktop Chrome or Edge. Both options are free and require no account. The downloaded planner works offline. The planner interface and its goal keywords are in Simplified Chinese.

![Desktop route map and Starscourge Radahn details in the bundled showcase](docs/images/planner-desktop.png)

## Quick start

1. Click **完整示例** in the top bar to open the [bundled showcase](examples/showcase.json). To plan your own run, use **周目目标** (Journey Goals) and **添加目标** (Add Goals). You can also paste `拿月隐，完成菈妮支线，尽量少打 Boss 通关` to plan for Moonveil and Ranni’s quest while keeping the boss count down. Click **解析目标** to read the keywords, review the required goals and preferences, and click **生成路线** to generate the route.
2. Open **路线规划** (Route Planning) to inspect prerequisites and alternate entrances. Choose a fight to check gear and upgrade requirements. In **战斗试排**, drag fights to try a new order. Click **采用试排** to apply it. When you change goals, preview the new route before applying it.
3. Open **执行清单** (Checklist) and tick off steps by phase and visit as you play. Click **保存方案** to keep a named copy. Use **我的方案** (My Plans) to export JSON for backups or import a plan on another device.

If a route is already open, save a copy you want to keep. Then click **从零开始** (Start Fresh) in Journey Goals. Select your goals and use **预览改线** and **应用改线** to preview and apply the new route.

Try selecting Starscourge Radahn in the showcase to see how the fight unlocks Nokron. Open the Fire Giant’s battle details to raise Moonveil’s upgrade target and see which somber smithing stones the route still needs. A preference to avoid night fights or specific bosses can yield to a required prerequisite. Use the route node’s right-click **排除** command for a strict exclusion.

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

## Project information

[Release review](docs/p4/readiness.md) · [Changelog](CHANGELOG.md) · [Roadmap](docs/roadmap.md) · [Contributing](CONTRIBUTING.md) · [AI contributor guide](AGENTS.md)

The project’s original code is [MIT-licensed](LICENSE). Map layouts, region symbols, and scenery are drawn for the project. Dependencies and location hints are documented with their sources and licenses. [Third-party notices](THIRD_PARTY_NOTICES.md)
