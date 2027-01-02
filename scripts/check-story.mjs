import { closingAt } from '../src/games/elden-ring/itinerary.ts'
import { npcAdditions } from '../src/games/elden-ring/npcReview.ts'
import { packVersion, gameVersion, patchLabel } from '../src/games/elden-ring/version.ts'
import { auditAcquisitions } from './check-acquisitions.mjs'
import { atlas, ids, edges } from '../src/games/elden-ring/world.ts'
import { engine, freshStart, keys, rules, routeBattles } from '../src/games/elden-ring/progress.ts'
import { nodes, by } from '../src/journey/model.ts'
import { regionOf, planeOf, connections } from '../src/journey/geography.ts'
import { equipment, choices } from '../src/games/elden-ring/equipment.ts'
import { sites } from '../src/games/elden-ring/sources.ts'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// This index is evidence for reviewers. Gameplay decisions come only from the game pack.
const people = `白金之子艾尔帕斯|albus secret|秘密符节右半与合符，拟态罐子定位靠提示
贝纳尔|merchantBernahl manorBernahl bernahlSword bernahlStock manorStock vargram bernahlReward bernahl|破屋、官邸、王城双人委托及天空城入侵
黑卫兵|ryaNecklace meetBoggart boggart moatCurse killBoggart blackguardEnd|先买虾可开启迁移，早杀与外壕冲突
铁匠修古|hold spiritTune roderika|圆桌调灵对话，强化另走材料回放
布莱泽|blaiddHowl blaiddGaol blaiddStudy intel blaiddFree endBlaidd|雾林、监牢、调查、获释与塔外决战
尤拉|killYura ravenmount yuraLast yuraRelic yuraSword yuraArt eleonora shabririEnd|早杀与学院红符互斥，第二教堂与雪山分别判定
柏克|coastChiefs boc bocGold prattle beautiful rebirth|取针、黄金针、唤声泥颅与重生选择
柯林与金面具|corhyn corhynRoad corhynDeath corhynRelics mask corhynCity maskAlone immutableShield law lawMiriel lawCorhyn smithRetort regression maskSnow runeOrder|两位教师、雕像前临时智力与 FP、可选雪山回访及灰城
狩猎死亡的 D|killD dShop dagger dArmor dGone dBell dStock|初遇早杀、死根教学、短剑、孪生套装与铃珠转售
D 的弟弟|dArmor twin dBrother dRevenge twinSword|宝座回访或导水桥复仇，取回孪生套装与剑
狄亚罗斯|diallosLake diallosManor diallos diallosKill jarAttack jarFarewell diallosLoot|早杀或官邸至壶村，委托或拉卡德、遇袭与刷新
食粪者|gaol gaolKill dung-eater runeCurse potionDung dungArmorNow dungPuppet gavel|开门、外壕、五枚诅咒或药水、监牢早杀
艾德格|irina morneKeep morne edgar killEdgar edgarLoot|送信与城堡战、破屋入侵或提前击杀的葡萄和武器
恩夏|ensha|入侵与符节，圆桌传送合并
菲雅|dagger cursemark fiaMove fiaRefuse fiaEmbrace fiaKill fiaHug lichdragon runeDusk|点火跳过短剑、拒绝后再谈、早杀、交咒痕与入梦
葛托克|darkRoom gostocGate gostocShop gostocAway gostocTrade killGostoc gostocBell throne gostocThrone gostocStock|两段商店窗口，早死保留普通货物，王座古龙岩失效
基甸|discardPotion gideonDynasty gideonTree gideonBlood gideonReport gideon|处理药水、王朝与圣树情报、黑剑截止及灰城战
大壶|siofraWell elevatorJar great-jar|升降机、峡谷及三场红符，合并为一项挑战
古兰格|rootGift1 rootGift2 rootGift3 rootGift4 quellBeast rootGift5 rootGift6 rootGift7 rootGift8 gurranq|九个不同来源、累计交付、第四份后平息敌意
海妲|grapesCastle grapesRuins edgar hyettaLake hyettaRuins hyettaBridge vyke hyetta seal|三枚普通葡萄、指痕葡萄、三指与印记
伊吉|ijiShop iji|布莱泽或加入菈妮后解锁商店、任务善后
伊蕾娜|irina|送信起点
亚历山大|alexEarly alexDunes alexLava alexDuel|早取与决斗互斥，非必需相遇未拆
小壶|jarTalk jarKill jarAttack jarFarewell jarBairn|交遗物可独立进行，若狄亚罗斯迁入则先完成盗猎事件
肯尼斯|kennethFort kenneth throne|要塞回报可独立完成，涅斐丽继位不强制肯尼斯在场
勒缇娜|lakeHound albus latenna solHalf secret apostate|洞窟、右半、左半截止、离教废屋
梅琳娜|hold audience rold forge frenzy cure|邀请、圆桌、恩雅与点火时序
米莉森与格威|oneil repairNeedle millicent gowryShop prosthesis pestThreads windmill earlyProsthesis aid-millicent duel-millicent gowryEnd needle|修针、商店、义手、协助与挑战、格威遗物
米利耶|teachMiriel academyScrollMiriel lawMiriel miriel ranniAbsolve sellenAbsolve|授课与赎罪分开。三卷轴、八祷告书分别选择教师
涅斐丽|killNepheli spearGift nepheliVillage hawk nepheli potionNepheli throne|早杀、白金村、风暴鹰、药水和王座
帕奇|patchesChest patchesKill patchesMercy patchesShop patchesBell patchesStock tragoth patchesReturn deadPatches|饶恕与击杀互斥、商店、委托、回访
毕迪|pidiaShop tutorsGone pidia pidiaNepheli pidiaDolores pidiaBell pidiaStock|交刀或下药后回收铃珠，按涅斐丽是否服药区分傀儡
菈妮|joined amberBetrayal ranniAbsolve delivered sword endStars|祭典暂停、下药暂停与赎罪、交刀与结局
罗德莉卡|hold spiritTune roderika|圆桌修古对话，骨灰强化不在装备库
罗杰尔|rogierStorm rogierRapier black-assassin rogier rogierDeath|城内教学、圆桌赠剑、烙印、沉睡后遗物
菈雅|ryaNecklace ryaRide ryaAmnion ryaLeave ryaForget ryaKill ryaReward|邀请传送、羊膜、离开、遗忘及击杀结局
瑟濂与杰廉|pumpkin sellenHostile sellenAbsolve sellenStudy azur sealbreaker lusat sellenSoul castleReset jerrenRuins aid-sellen aid-jerren sellenFinal|拜师、起源法术、解封、移植、杰廉和大书库分支
塞尔维斯|blaidPotion discardPotion potionNepheli potionDung selShop potionCellar puppets scheme charm amberBetrayal tutorsGone selRuins selBell selStock dungPuppet|三种处置互斥、傀儡、交刀或下药截止与遗物
夏玻利利|shabriri shabririEnd|雪山相遇，不作为三指硬门槛
塔妮丝|guestKey istvan rileigh juno tanithVisit tanithStrike tanithKnight|三次委托、回访和骑士
托普斯|thopsMeet academyRoof secondKey thops thopsReturn convertedTower|第二把钥匙、交付、回访和边境塔
梵雷|audience rose dynasty favor maidenInhibit maidenChapel medal varre|恩雅、离线入侵、两处染布、勋章及红符，联网不计入`
const passages = `bridge|morneRoad|半岛道路
trap|selliaTrap|龙息废墟至坑道，回程限制
abduction|abductor virgins|水车底被吞入后传送至拷问所
rya|ryaNecklace ryaRide|取回项链后经菈雅传送
chapel|chapelWay|四钟楼回访开局礼拜堂
isolatedSky|belfrySky|四钟楼孤岛，仅能取得平台物品
isolatedCity|belfryNok|四钟楼孤立平台，不能绕过陨石坑
rootWall|sewerPass deepAccess|王城下水道暗墙，毋须接受癫火
castle|iron|关卡
godrick|godrick|关卡
bypass|-|山路，不强制击杀葛瑞克
key|academyKey|钥匙
manorRoad|-|王室领地废墟北侧幻影墙，无需打地下室 Boss
east|-|沿路进入盖利德，教堂入侵不作为区域门槛
north|-|从奇列姆废墟向东越沟至龙墓西方，不强制走瑟利亚
sanctum|sanctumWay|第三教堂后传送
festival|festival radahn|祭典触发与参战
lift|lift|完整符节
cliff|cliff|断崖登顶
volcano|volcanoRoad manorGate|山路入官邸
volcanoHouse|guestKey prisonTown noble manorDoor juno rykard|牢镇或委托觐见
ley|hold audience sentinel capital|守卫与大卢恩
rold|rold|禁域和升降机合并
secret|albus niall solHalf secret|两半符节
ordina|ordina tree-knight|点四灯后传送入圣树
forge|forge|点火
black|maliketh|灰城切换
final|loux beast|黄金树
well|siofraWell|乘井下行
crater|radahn nokron|陨石坑
falls|roots|石像鬼与石棺合并
prince|champions audience capital|深根传送门与大卢恩
rootBoat|deepAccess necropolis lakeRot|深根至主流
eastWell|ainselWell|仅到下游
renna|delivered ranniPortal doll|交刀后使用塔顶传送门
river|doll shadow|地下段合并
waterfall|lakeRot waterfall|大回廊石棺
astel|astel moon|登坛另需戒指
varre|rose dynasty favor medal|入侵、染布与勋章
portal|secret snowPortal mohgAccess|雪原西侧传送门`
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
for (const [name, refs] of npc) assert.notEqual(refs, '-', name + ' 只有文字，没有进度行动')
// Replay actual prefixes, not synthetic flags. A lockout must never offer a
// continuation through that same cut-off. Rolling back must restore the witness.
const npcActions = new Set(npc.flatMap(([, refs]) => refs.split(' ')))
for (const key of npcAdditions) assert.ok(npcActions.has(key), '人物索引缺少行动 ' + key)
let joint = 0
function replay(state, actions, goals) {
  for (const k of actions) {
    assert.equal(engine.gate(state, k), true, '手排前置 ' + k)
    state = engine.apply(state, k)
  }
  for (const k of goals) assert.equal(engine.value(state, k), true, k)
}
let locks = 0,
  recoverable = 0
for (const k of npcActions) {
  const path = engine.solve(freshStart, [k])
  assert.ok(path?.length, k)
  assert.equal(engine.value(path.reduce(engine.apply, freshStart), k), true, k)
  if (rules[k].oneOf) continue
  assert.equal(engine.solve(freshStart, [k], new Set([k])), null, k)
  for (const closes of rules[k].before ?? []) {
    const closedPath = engine.solve(freshStart, [closes], new Set([k]))
    if (!closedPath) continue
    const prefix = closedPath.slice(0, -1).reduce(engine.apply, freshStart)
    const after = engine.apply(prefix, closedPath.at(-1))
    assert.equal(engine.gate(after, k), false, k + ' closed by ' + closes)
    assert.equal(engine.solve(after, [k]), null, k + ' impossible after ' + closes)
    locks++
    let current = freshStart
    const first = closedPath.find((t) => {
      current = engine.apply(current, t)
      return rules[k].before.some((x) => engine.value(current, x) === true)
    })
    assert.ok(first, k + ' cutoff not seen')
    if (!rules[first].before?.includes(k)) {
      assert.ok(closingAt(closedPath, []).get(first)?.includes(k), k + ' deadline ' + first)
      assert.ok(!closingAt(closedPath, [k]).get(first)?.includes(k), k + ' excluded')
    }
    let success = false
    for (let step = closedPath.length - 1; step >= 0; step--) {
      const kept = closedPath.slice(0, step)
      const earlier = kept.reduce(engine.apply, freshStart)
      const rescue = engine.solve(earlier, [k])
      if (!rescue) continue
      replay(freshStart, [...kept, ...rescue], [k])
      if (step === closedPath.length - 1) recoverable++
      success = true
      break
    }
    assert.ok(success, k + ' must still be reachable before the branch')
    const merged = engine.solve(freshStart, [k, closes])
    if (merged) {
      replay(freshStart, merged, [k, closes])
      assert.ok(
        engine.value(merged.slice(0, merged.indexOf(k)).reduce(engine.apply, freshStart), closes) !==
          true,
        k + ' before ' + closes,
      )
      joint++
    }
  }
}
const roads = parse(passages)
assert.deepEqual(new Set(roads.map(([k]) => k)), new Set(edges.map((e) => e.id)))
const paths = equipment.flatMap(choices)
const report = auditAcquisitions()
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
  '由 [检查脚本](../../scripts/check-story.mjs) 生成。修改规则或下方核对索引后运行 `npm run coverage:write`。CI 用 `npm run data:check` 核对引用和报告差异。数据包为 ' +
    packVersion +
    '，本体首周目，按[官方补丁 ' +
    patchLabel +
    '](' +
    gameVersion.source +
    ') 规划，核对日期 ' +
    gameVersion.checked +
    '。',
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
add('## 获取路径与战斗覆盖')
add()
add(
  `[逐项清单](acquisitions.md)对照 [Roundtable 地区战斗](https://roundtablehold.net/checklists/bosses.html)的 ${report.indexed} 行，映射到 ${report.matched} 个本地战斗。两场多阶段战斗各合并一次。该清单不涵盖游戏中的所有敌人。`,
)
add()
add(
  `在 ${paths.length} 条路径中，${report.explicit} 条有进度或战斗门槛，其中 ${report.gates} 条使用进度条件。${report.additions} 条通过[逐路径映射](../../src/games/elden-ring/acquisitionGates.ts)细化了来源。其余 ${count(paths, plain)} 条中，${count(paths, (p) => plain(p) && p.random)} 条为刷取，${count(paths, (p) => plain(p) && !p.random && p.conditional)} 条保留当地条件确认，${count(paths, (p) => plain(p) && !p.random && !p.conditional)} 条按当地拾取或交易安排。各条核对结果见[当地来源](local-review.md)。`,
)
add()
add(
  '装备来源按物品 ID 和路径编号绑定。交付类技能会约束书籍、老师和时限。同一卷轴或祷告书的不同教师互斥。追忆兑换与恩雅出售的装备同时检查对应战斗和面见恩雅。手动确认不能越过未达成的门槛。',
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
add('### 无进度父边的额外遭遇')
add()
add(
  '原 27 场中，亨利克斯已接入加入官邸前的时限，萨米尔古英雄接入监牢用钥条件。这两场已进入进度规则。下表按当地触发方式核查其余遭遇，不强制添加无关战斗。见[逐组依据](../p3/encounters.md#早期地区战复核)。',
)
const local = [
  ['夜间出现', 'bellum bridge warmaster weep-night lake-night vows isolated'],
  [
    '进入当地地下城',
    'bell1 sellia-beast murkwater storm-cat morne-tunnel impaler tombsward road-cat academy-cat caelid-cat minor-cat',
  ],
  ['到场触发入侵', 'nerijus anastasia-church'],
  ['当地小黄金树', 'weep-avatar west-avatar east-avatar caelid-avatar dragon-avatar'],
]
for (const id of local[1][1].split(' '))
  assert.ok(sites.find((site) => site.id === id)?.rewards?.length, id)
const idsWithoutParents = local.flatMap(([, v]) => v.split(' '))
assert.deepEqual(new Set(idsWithoutParents), new Set(nodes.filter(unknown).map((n) => n.id)))
assert.equal(idsWithoutParents.length, new Set(idsWithoutParents).size)
for (const n of nodes.filter(unknown))
  assert.equal(!!n.night, local[0][1].split(' ').includes(n.id), n.id)
table(
  ['触发方式', '遭遇'],
  local.map(([type, v]) => [
    type,
    v
      .split(' ')
      .map((id) => by[id].short)
      .join('、'),
  ]),
)
add('## 世界入口索引')
add()
add(
  '索引列出当前世界图的全部连接。关联行动可以是经过该入口的示例，未必是唯一入口或硬性条件。横线表示只有通行记录。四条无独立行动的道路见[通行依据](../p1-coverage.md#普通道路复核)。分区缺少的其他入口见 [P1](../p1-coverage.md)。',
)
table(
  ['通行', '关联行动 ID', '处理方式'],
  roads.map(([id, ref, notes]) => [edges.find((e) => e.id === id).name, ref, notes]),
)
add('## NPC 与跨任务影响')
add()
add(
  '对照 [Roundtable 本体 NPC 清单](https://roundtablehold.net/checklists/npc_questlines.html) 的 42 组人物，列出已关联行动和人工核对范围。共享任务可以引用同一行动。动作覆盖与全部对白分支分别核对。未复制攻略正文。',
)
add(
  '逐项核对 ' +
    npcActions.size +
    ' 个关联进度（含自动事实）。对可执行行动从空白起点求解，按已有截止条件构造 ' +
    locks +
    ' 条真实失效路线，检查截止后拒绝补排。其中 ' +
    recoverable +
    ' 条撤回最后一步后可重新推导，其余须回到更早的分岔。逐步回放恢复动作并验证清单截止提示与排除项。另有 ' +
    joint +
    ' 对条件能同时满足，已检查先后顺序。单项求解不代表同一周目可完成全部分支。',
)
add()
table(['人物', '关联行动 ID', '触发、分歧与限制'], npc)
add('## 本轮交叉检查与资料边界')
add()
add(
  '- 世界与战斗对照 242 行参考战斗、53 处[地牢](world-review.md)和[固定采集点](../p3/coverage.md)。地下城不按每条走廊拆节点，散落材料未取得穷尽目录。',
)
add(
  '- 装备逐件试排与重载见[装备测试](../../tests/equipment.test.mjs)。[当地来源](local-review.md)区分刷取、开局自报与独立门槛。',
)
add(
  '- 学院、封印和盖尔坑道按可定位的固定采集段分别规划 9、4、7 块，保留[整矿数量分歧](../p3/network.md)。',
)
add(
  '- 人物的跳步、死亡、商店、敌对和赎罪见[分支核对](npc-review.md)。[路线资源](route-supplies.md)包括钥匙、龙飨、复制和施法检查。无需读取游戏存档。具体适用范围见[桌面评审](readiness.md)。',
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
