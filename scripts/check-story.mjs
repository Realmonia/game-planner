import { atlas, ids, edges } from '../src/games/elden-ring/world.ts'
import { keys, rules, routeBattles } from '../src/games/elden-ring/progress.ts'
import { nodes, by } from '../src/journey/model.ts'
import { regionOf, planeOf, connections } from '../src/journey/geography.ts'
import { equipment, choices } from '../src/games/elden-ring/equipment.ts'
import { sites } from '../src/games/elden-ring/sources.ts'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// This index is evidence for reviewers. Gameplay decisions come only from the game pack.
const people = `白金之子艾尔帕斯|albus secret|秘密符节右半与合符，拟态罐子定位靠提示
贝纳尔|vargram|王城双人委托，天空城入侵触发细节待核
黑卫兵|boggart moatCurse|迁至外壕与诅咒窗口，对话和购买手验
铁匠修古|roderika|关联调灵对话，武器强化另由库存回放，未拆铁匠全部阶段
布莱泽|intel iji|祭典线索与善后，监牢对话未拆
尤拉|ravenmount eleonora shabriri|学院红符和第二教堂，非全程护送
柏克|boc beautiful rebirth|赞美与重生互斥，道具持有手验
柯林与金面具|mask regression maskSnow runeOrder|回归性原理、雪山和灰城，临时换装手验
狩猎死亡的 D|dagger|短剑交付，对话阶段合并
D 的弟弟|twin dBrother|交付孪生套装和回访，穿戴状态手验
狄亚罗斯|diallos jarBairn|官邸与壶村，刷新次数手验
食粪者|gaol dung-eater runeCurse potionDung|开门、外壕、五枚诅咒或药水
艾德格|irina morne edgar|送信与复仇者，城堡回访合并
恩夏|ensha|入侵与符节，圆桌传送合并
菲雅|cursemark fiaHug lichdragon runeDusk|死眠梦境和修复卢恩，拥抱对话合并
葛托克|throne|王座商店关联，存活及库存待确认
基甸|gideonReport gideon|情报和灰城战，其他情报未逐个拆分
大壶|great-jar|三红符合并
古兰格|gurranq|交付里程碑，死根数量与敌对恢复手验
海妲|hyetta seal|葡萄与三指，单个葡萄未拆全
伊吉|iji|善后，商店库存手验
伊蕾娜|irina|送信起点
亚历山大|alexEarly alexDunes alexLava alexDuel|早取与决斗互斥，非必需相遇未拆
小壶|jarBairn|遗物与壶村，刷新对话合并
肯尼斯|kenneth throne|要塞与王座
勒缇娜|latenna apostate|加入与离教废屋，保守安排在索尔城前
梅琳娜|rold forge frenzy cure|点火时序，离开不可逆，圆桌邀请为文字
米莉森与格威|millicent prosthesis windmill earlyProsthesis aid-millicent duel-millicent needle|义手、协助和挑战分支，格威商店手验
米利耶|miriel|结缘教堂，赎罪与卷轴未逐一建模
涅斐丽|nepheli potionNepheli throne|风暴鹰与药水分支
帕奇|patchesMercy tragoth|饶恕和大角委托，后续商店未拆
毕迪|pidia|回访，傀儡掉落条件手验
菈妮|joined delivered sword endStars|祭典暂停、交刀与结局
罗德莉卡|roderika|调灵里程碑，骨灰强化另待建模
罗杰尔|rogier|调查环节压缩，死亡阶段未全拆
菈雅|ryaNecklace ryaAmnion ryaLeave ryaForget|项链、羊膜与离开或遗忘，提前击杀未拆
瑟濂与杰廉|sellenSoul aid-sellen aid-jerren|移植与大书库分支，起源魔法走访合并
塞尔维斯|scheme charm potionNepheli potionDung|药水分配与交刀截止，傀儡库存手验
夏玻利利|shabriri|雪山相遇，不作为三指硬门槛
塔妮丝|istvan rileigh juno tanithVisit|三次委托和回访
托普斯|thops|第二把钥匙和回访合并
梵雷|rose dynasty|首枚大卢恩与离线委托，联网入侵未拆`
const passages = `bridge|-|道路
castle|iron|关卡
godrick|godrick|关卡
bypass|-|山路，不强制击杀葛瑞克
key|academyKey|钥匙
manorRoad|-|道路
east|-|道路
north|-|道路
sanctum|-|传送点索引
festival|festival radahn|祭典触发与参战
lift|lift|完整符节
cliff|cliff|断崖登顶
volcano|altus|常规方向，近路未全拆
volcanoHouse|noble rykard|牢镇或觐见，官邸入口未独立拆分
ley|sentinel capital|守卫与大卢恩
rold|rold|禁域和升降机合并
secret|secret|两半符节
ordina|tree-knight|谜题仅为文字条件
forge|forge|点火
black|maliketh|灰城切换
final|loux beast|黄金树
well|-|升降井索引
crater|radahn nokron|陨石坑
falls|roots|石像鬼与石棺合并
prince|champions capital|深根传送门与大卢恩
rootBoat|roots lakeRot|棺材路线合并
eastWell|-|升降井索引
renna|delivered doll|交刀与传送合并
river|doll shadow|地下段合并
waterfall|lakeRot|双入口共用
astel|astel moon|登坛另需戒指
varre|dynasty|勋章与委托合并
portal|secret blood-lord|西侧传送门未独立拆分`
function parse(text) {
  const rows = text.split('\n').map((line) => line.split('|'))
  assert.equal(new Set(rows.map((r) => r[0])).size, rows.length)
  for (const [name, refs, description] of rows) {
    assert.ok(name && description && refs)
    if (refs !== '-')
      for (const key of refs.split(' ')) assert.ok(keys.includes(key), name + ' missing ' + key)
  }
  return rows
}
const npc = parse(people)
assert.equal(npc.length, 42)
const roads = parse(passages)
assert.deepEqual(new Set(roads.map(([k]) => k)), new Set(edges.map((e) => e.id)))
const paths = equipment.flatMap(choices)
const overlap = sites.filter((s) => s.boss && keys.includes(s.id))
const count = (rows, filter) => rows.filter(filter).length
const unknown = (n) => n.site && !n.parents.length
const plain = (p) => !p.boss && !p.gate
const routes = new Set(nodes.map((n) => n.id))
assert.equal(nodes.length, routes.size)
assert.equal(nodes.length, keys.length + count(sites, (s) => s.boss) - overlap.length)
for (const c of connections) assert.ok(routes.has(c.from) && routes.has(c.to) && c.from !== c.to)
for (const p of paths) assert.ok(atlas[p.place])
for (const n of nodes) assert.ok(atlas[regionOf(n)])
const lines = []
const add = (s = '') => lines.push(s)
const table = (headers, rows) => {
  add()
  for (const row of [headers, headers.map(() => '---'), ...rows]) add('| ' + row.join(' | ') + ' |')
  add()
}
add('# P4.9 · 本体范围与缺口')
add()
add(
  '由 [检查脚本](../../scripts/check-story.mjs) 生成。修改规则或下方核对索引后运行 `npm run coverage:write`。CI 用 `npm run data:check` 核对引用和报告差异。数据包为 base-4，本体首周目，资料对照日期 2026-12-25，未指定实机补丁。',
)
add()
add('## 关系图与回放')
add()
add(
  `共 ${keys.length} 个进度记录，含 ${routeBattles.length} 个可做战前准备的行动和 ${count(keys, (k) => rules[k].oneOf)} 个自动事实。另有 ${count(sites, (s) => s.boss)} 场地区战斗，其中 ${overlap.length} 场和进度记录同 ID。去重后 ${nodes.length} 个节点，${count(nodes, (n) => n.fight)} 个战斗节点，${connections.length} 条候选关系，${count(connections, (e) => planeOf(by[e.from]) !== planeOf(by[e.to]))} 条跨层。地上 ${count(nodes, (n) => planeOf(n) === 'surface')}，地下 ${count(nodes, (n) => planeOf(n) === 'underground')}。`,
)
add()
add(
  `[剧情回归](../../tests/story.test.mjs)逐个从空白起点推导、重载、核对图中父节点并尝试破坏前置或时限。包含 ${count(keys, (k) => rules[k].terminal)} 种互斥结局、${count(keys, (k) => rules[k].count)} 个计数条件、${count(keys, (k) => rules[k].via)} 个任选入口和 ${count(keys, (k) => rules[k].before)} 个截止条件。[王城用例](../../tests/progress-gates.test.mjs)覆盖十对来源及老翁掉落先于碎星，[桌面回归](../../tests/encounters-browser.mjs)覆盖交互。测试验证规则内的一致性，无法发现所有尚未录入的条件。`,
)
add()
add('## 分区盘点')
add()
add(
  `节点和战斗按图中分区统计。装备按取得路径统计，共 ${equipment.length} 件、${paths.length} 条路径。无门槛字段表示没有 gate 或 boss，共 ${count(paths, plain)} 条，可能还需寻找、购买或对话。条件确认 ${count(paths, (p) => p.conditional)} 条，随机刷取 ${count(paths, (p) => p.random)} 条，各列可以重叠。地区战无父边一栏仅统计额外遭遇，共 ${count(nodes, unknown)} 场，不代表开局可达。`,
)
table(
  ['地区', '节点', '战斗', '地区战无父边', '装备路径', '无门槛字段', '条件确认', '刷取'],
  ids.map((id) => {
    const row = nodes.filter((n) => regionOf(n) === id),
      list = paths.filter((p) => p.place === id)
    return [
      atlas[id].name,
      row.length,
      count(row, (n) => n.fight),
      count(row, unknown),
      list.length,
      count(list, plain),
      count(list, (p) => p.conditional),
      count(list, (p) => p.random),
    ]
  }),
)
add('仍需区分无剧情门槛、夜间、点火、传送和其他未拆前置的地区战如下。')
table(
  ['地区', '没有父边的额外遭遇'],
  ids
    .map((id) => [
      atlas[id].name,
      nodes
        .filter((n) => regionOf(n) === id && unknown(n))
        .map((n) => n.short)
        .join('、'),
    ])
    .filter(([, s]) => s),
)
add('## 世界入口索引')
add()
add(
  '索引列出当前世界图的全部连接。关联行动可以是经过该入口的示例，未必是唯一入口或硬性条件。横线表示只有通行记录。分区缺少的其他入口见 [P1](../p1-coverage.md)。',
)
table(
  ['通行', '关联行动 ID', '处理方式'],
  roads.map(([id, ref, notes]) => [edges.find((e) => e.id === id).name, ref, notes]),
)
add('## NPC 与跨任务影响')
add()
add(
  '对照 [Roundtable 本体 NPC 清单](https://roundtablehold.net/checklists/npc_questlines.html) 的 42 组人物，列出已关联行动和人工核对范围。共享任务可以引用同一行动。仅有关联提示、对话合并和商店条件的项目保留在 P4.2。未复制攻略正文。',
)
table(['人物', '关联行动 ID', '触发、分歧与限制'], npc)
add('## 未签全量验收的项目')
add()
add(
  '- P1 与 P3.6 对照 [地区战斗索引](https://roundtablehold.net/checklists/bosses.html) 仍有遗漏，例如宁姆格福的大树守卫。索引有同名多地点、合战和野外遭遇，未逐个确认对应关系。现有 [资源清单](../p3/coverage.md) 也不含全部地图散落材料。',
)
add(
  '- P3.3b、P3.3c 逐件试排与重载见 [装备测试](../../tests/equipment.test.mjs)。任务道具、商店解锁、特殊效果和随机结果仍需核对。DLC 未计入。',
)
add('- P3.5 有 [170 个网络对照值](../p3/network.md)，三处矿点分歧按保守值。实机记录 0 条。')
add(
  '- P4.1 和 P4.2 仍须按补丁核对跳步、死亡、敌对、赎罪和隐藏分支。圆桌面见恩雅是取得与进城步骤的操作提示，未独立检查。换装施法、钥匙消耗和个别 NPC 存活也不在自动判断范围。',
)
add()
const output = lines.join('\n')
const file = new URL('../docs/p4/coverage.md', import.meta.url)
if (process.argv.includes('--write')) writeFileSync(file, output)
else
  assert.equal(
    readFileSync(file, 'utf8').replaceAll('\r', ''),
    output,
    'P4 coverage stale, run npm run coverage:write',
  )
console.log(
  'P4 references checked:',
  npc.length,
  'NPC groups,',
  roads.length,
  'passages,',
  nodes.length,
  'nodes,',
  paths.length,
  'equipment paths',
)
