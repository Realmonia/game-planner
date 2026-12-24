const app = document.getElementById('app')
const games = [
  {
    title: '交界地手札',
    name: '艾尔登法环',
    plan: '月隐 · 菈妮支线',
    tabs: ['周目目标', '路线与强化', '地区行程'],
    quote: '想拿一把武器，尽量少打 Boss，完成菈妮支线并通关。',
    pref: ['少打 Boss', '少排步骤'],
    extra: '交刀前领取魔力对蝎',
    stages: ['月隐开局', '祭典与永恒之城', '完成菈妮线', '王城与终局'],
    advice: [
      '先拿到武器，再检查下场战斗前的强化预算。',
      '同一目的地有两个入口，比较额外战斗和取符节的步骤。',
      '交刀会影响护符窗口。月光祭坛还要等戒指与艾丝缇两项齐备。',
      '查看何时满足王城入口条件，再从终局行程回看缺项。',
    ],
  },
  {
    title: '博德之门 3',
    name: 'BG3',
    plan: '双人队 · 游荡者',
    tabs: ['队伍目标', '升级与配装', '章节行程'],
    quote: '想让主角和队友尽早成型，关键装备只有一件，尽量少洗点。',
    pref: ['主角优先', '队友优先'],
    extra: '保留一件过渡装备',
    stages: ['确定职责', '分配装备', '转职检查', '进入下一章'],
    advice: [
      '主角负责先手，队友负责控制。',
      '同一件物品只能分给一人，另一人需要过渡选择。',
      '核对自定的转职等级和待分配装备。',
      '确认本章准备后再离开。',
    ],
    places: ['开局营地', '第一章 · 补给点', '营地 · 角色调整', '章节出口'],
    marks: ['开局', '取得装备后', '自定等级', '离开本章前'],
    controls: ['4 级', '5 级', '6 级'],
    setting: '计划转职等级',
    detail: '示例用一件唯一装备代表队内争用，未载入实际职业和装备规则。',
  },
  {
    title: '欧陆风云 IV',
    name: 'EU4',
    plan: '世界征服 · 双战线',
    tabs: ['战役目标', '扩张与节奏', '战区计划'],
    quote: '准备打一局世界征服，先定 1500 年收入目标，再按局势切换征服方向。',
    pref: ['优先西线', '优先东线'],
    extra: '保留备用战线',
    stages: ['开局定位', '第一次扩张', '1500 年复盘', '下阶段计划'],
    advice: [
      '先确定对局目标、版本与起始国家。',
      '先后顺序由玩家决定，外交态势需在出兵前核对。',
      '用实际收入与目标对照，允许偏离。',
      '根据结果调整下个战区，不自动推定宣战可行。',
    ],
    places: ['核心区', '优先战区', '国内经济', '候选战区'],
    marks: ['开局', '首轮扩张', '1500 年', '下一轮'],
    controls: ['40', '60', '80'],
    setting: '1500 年月收入目标',
    detail: '假设记录的月收入为 52。目标数值仅供交互演示，偏差不会锁死扩张路线。',
  },
]
const layoutNames = ['A　分步规划', 'B　同屏联动', 'C　按阶段']
const ideas = [
  '先说玩法，再调细节，最后检查每次到访。',
  '目标、路线和地区同时可见。适合来回权衡多个约束。',
  '先选择一个阶段，再看这个阶段的准备、地点和后续影响。',
]
const key = 'gp.workflow.review.v1'
function blank() {
  return {
    pick: 0,
    equip: 0,
    extra: false,
    lv: 4,
    source: 1,
    phase: 1,
    gate: 0,
    cursor: 'grace',
    tab: 0,
  }
}
let state = { game: 0, layout: 0, drafts: games.map(blank) }
let saved = true
try {
  const v = JSON.parse(localStorage.getItem(key))
  if (
    v &&
    [0, 1, 2].includes(v.game) &&
    [0, 1, 2].includes(v.layout) &&
    v.drafts?.length === 3 &&
    v.drafts.every(
      (d) =>
        d &&
        [0, 1].includes(d.equip) &&
        [0, 1].includes(d.pick) &&
        [0, 1].includes(d.source) &&
        [0, 1, 2].includes(d.tab) &&
        [0, 1, 2, 3].includes(d.gate) &&
        [0, 1, 2, 3].includes(d.phase) &&
        [1, 2, 3, 4].includes(d.lv),
    )
  )
    state = v
} catch {
  saved = false
}
const format = (n) => Number(n).toLocaleString('en-US')
const button = (id, n, text, on, cls = '') =>
  `<button type="button" class="${cls}" data-set="${id}" data-n="${n}" ${on === undefined ? '' : `aria-pressed="${on}"`}>${text}</button>`
const choice = (id, items, on, cls = 'choices') =>
  `<div class="${cls}">${items.map((a, i) => button(id, i, a, on === i)).join('')}</div>`
const card = (title, body, cls = '') =>
  `<section class="card stack ${cls}">${title ? `<h2>${title}</h2>` : ''}${body}</section>`
const note = (s) => `<div class="note">${s}</div>`
const list = (items) =>
  `<div class="list">${items.map(([a, b, c], i) => `<div class="entry"><span class="count">0${i + 1}</span><div><strong>${a}</strong><small>${b}</small></div>${c ? `<span class="tag">${c}</span>` : ''}</div>`).join('')}</div>`
const jump = (n, label) => button('goto', n, label + '　→', undefined, 'primary')
function render() {
  const { game, layout } = state,
    g = games[game],
    d = state.drafts[game],
    tab = d.tab,
    er = game === 0
  const route = sample.routes[(d.extra ? 2 : 0) + d.pick],
    actions = route.actions
  const index = (k) => actions.findIndex((a) => a[0] === k) + 1
  const step = (k) => actions[index(k) - 1]
  const bounds = [0, index('joined'), index('knife'), index('sword'), actions.length]

  const cursor = index(d.cursor)
  const at = cursor || (d.cursor === 'start' ? 0 : index('grace'))
  const gate = route.gates[d.gate]
  const spot = d.phase,
    ctl = Math.min(d.lv - 1, 2)
  const camp = game === 1,
    pref = g.pref[d.pick],
    gap = camp ? 0 : 52 - Number(g.controls?.[ctl])
  const gameResult = camp
    ? `${d.pick ? '队友' : '主角'}持有关键装备，${d.pick ? '主角' : '队友'}${d.extra ? '改用过渡装备' : '尚缺替代装备'}。`
    : `月收入 52，${gap >= 0 ? '超过目标 ' + gap : '距离目标还差 ' + -gap}。${d.extra ? '保留另一个战区作为备选。' : '本阶段仅跟踪优先战区。'}`
  const road = d.lv === 4 && d.source === 1
  const cost = road ? sample.road : sample.price[d.lv - 1],
    balance = sample.budget - cost
  const early = `${balance >= 0 ? '余' : '缺'} ${format(Math.abs(balance))} 卢恩`
  const entrance = d.pick ? '古遗迹断崖' : '迪可达斯大升降机'
  const toggle = button('extra', d.extra ? 0 : 1, (d.extra ? '✓　' : '＋　') + g.extra, d.extra)
  const opts = choice('pick', g.pref, d.pick)
  const equipNote = er && d.equip ? '<span class="bad">最终战 · 月隐配装待核对</span>' : ''
  const counts = er
    ? `<div class="kpi"><b>${actions.length}</b>进度步骤<b>${route.bosses}</b>战斗节点</div>${equipNote}`
    : `<span class="tag">${pref}　·　${g.controls[ctl]}</span>`
  const goals = er
    ? [
        d.equip
          ? ['最终战装备月隐', '取得后还需核对最终战配装与属性', '待核对']
          : ['取得名刀月隐', '拿到即可，允许中途换武器', '必达'],
        ['完成菈妮支线', '以拿到暗月大剑为检查点，结局另选', '必达'],
        ['完成通关', '本例用修复法环验证终点', '必达'],
      ]
    : camp
      ? [
          ['确定双人职责', '先手和控制分别配置', '目标'],
          ['分配关键装备', gameResult, '约束'],
          ['规划转职', '主角在 ' + g.controls[ctl] + ' 时检查条件', '自定'],
        ]
      : [
          ['世界征服', '选择国家与规则环境后开始', '目标'],
          ['1500 年月收入 ' + g.controls[ctl], gameResult, '自定'],
          ['安排扩张方向', pref + '，根据局势复查', '偏好'],
        ]
  const other = sample.routes[(d.extra ? 2 : 0) + (1 - d.pick)]
  const diff = er
    ? d.pick
      ? '断崖少排一步，但要打马卡尔。'
      : '升降机多排一步，省去马卡尔这场战斗。'
    : '当前选择 · ' + pref
  const brief = () =>
    card(
      '这次想怎么玩？',
      `<p class="quote">${g.quote}</p>${er ? '<h3>示例武器 · 名刀月隐</h3>' + choice('equip', ['拿到即可', '最终战装备'], d.equip) : note(g.detail)}<h3>优先考虑</h3>${opts}${toggle}<small>「＋」可增加本轮额外要求。示例使用固定拆解，切换偏好即时对比。</small>`,
      'lead',
    )
  const summary = () =>
    card(
      '这份计划要做到',
      list(goals) +
        (d.extra ? `<span class="tag">${g.extra}</span>` : '') +
        `<div class="rule"></div>${counts}<p>${diff}</p>${jump(1, '进入' + g.tabs[1])}`,
    )
  const upgrade = () =>
    er
      ? card(
          '罗蕾塔战前 · 月隐',
          `<p>选强化下限，看看哪里要多跑一趟。</p>${choice('level', ['+1', '+2', '+3', '+4'], d.lv - 1)}${d.lv === 4 ? choice('source', ['伊吉全买', '顺路取石 [4]'], d.source) : '<small>前三档按伊吉购买估算。</small>'}<div class="line"><span>强化与材料 ${format(cost)}</span><b class="${balance < 0 ? 'bad' : 'good'}">${early}</b></div>${note(road ? '盖利德追加瑟利亚结晶坑道，在湖区向伊吉购买前三档。' : balance < 0 ? '仅购买超出预算。试试顺路取石，或调低这一战的强化下限。' : '本例可从湖区采购，行程中移除额外的坑道采集。')}<small>独立预算 12,000，假定已拿月隐且可访问伊吉。费用按首周目示例估算，不模拟加点。</small>`,
        )
      : card(
          g.setting,
          choice('level', g.controls, ctl) + note(gameResult) + `<small>${g.detail}</small>`,
        )
  const fork = () =>
    card(
      er ? '亚坛入口取舍' : '优先顺序',
      opts +
        counts +
        `<p>${diff}</p>` +
        (er
          ? note(
              `另一路 · ${d.pick ? '升降机' : '断崖'}　${other.actions.length} 步 / ${other.bosses} 个战斗节点`,
            )
          : note(gameResult)),
    )
  const tasks = (arr, open = false) =>
    `<details ${open ? 'open' : ''}><summary>查看 ${arr.length} 个进度步骤</summary><ol start="${actions.indexOf(arr[0]) + 1}">${arr.map(([, n, p, b]) => `<li>${n} <small>· ${p}${b ? ' · 战斗' : ''}</small></li>`).join('')}</ol></details>`
  const phases = () =>
    `<div class="vline">${g.stages.map((s, i) => button('phase', i, `<i class="pin"></i><div><b>${s}</b><small>${er ? `第 ${bounds[i] + 1}–${bounds[i + 1]} 步 · ${['月隐 +' + d.lv, entrance, '月光祭坛', '修复法环'][i]}` : g.marks[i] + ' · ' + g.places[i]}</small></div>`, spot === i, 'station')).join('')}</div>`
  const generalPlace = () =>
    card(
      g.places[spot],
      `<span class="eyebrow">${g.marks[spot]}</span><p>${camp ? (d.extra ? '过渡装备已列入章节清单。' : '出发前复查装备持有人。') : pref + ' · 出兵前核对盟友与停战。'}</p>` +
        note(gameResult) +
        `<small>${g.detail}</small>`,
    )
  const station = () =>
    card(
      g.stages[spot],
      `<p>${g.advice[spot]}</p>` +
        (er
          ? tasks(actions.slice(bounds[spot], bounds[spot + 1]), true)
          : note(`${g.marks[spot]} · ${g.places[spot]}`)),
    )
  const nav = `<nav>${g.tabs.map((t, i) => button('tab', i, `<i>0${i + 1}</i>${t}`, i === tab)).join('')}</nav>`
  const focusGate = () =>
    `<div class="rail">${route.gates.map((p, i) => button('gate', i, '<div>' + p.region + '<small class="' + (at >= p.when ? 'good' : 'dim') + '">' + (at >= p.when ? '✓ ' : '○ ') + '第 ' + p.when + ' 步后</small></div>', !d.place && i === d.gate)).join('')}</div>`
  const gateView = () => {
    if (d.place && actions.some((a) => a[2] === d.place)) {
      const here = actions.filter((a) => a[2] === d.place)
      return card(
        here[0][2],
        note('本例只记录到访顺序，尚无独立的地区入口判断。') +
          here
            .map((a) =>
              button('moment', index(a[0]), '第 ' + index(a[0]) + ' 步　' + a[1], index(a[0]) === at),
            )
            .join(''),
      )
    }
    const available = at >= gate.when
    const chosen = actions.filter((a) => a[2] === gate.region)
    return card(
      gate.region,
      `<div class="line"><span class="${available ? 'good' : 'gold'}">${available ? '入口条件已齐' : '入口尚缺条件'}</span><small>最早 · 第 ${gate.when} 步后</small></div><div class="road"><div>${gate.needs.map((k) => `<span class="${index(k) <= at ? 'good' : 'dim'}">${index(k) <= at ? '✓' : '○'} ${index(k)} · ${step(k)[1]}</span>`).join('')}</div><b>→</b><span>${gate.label}</span></div><div class="line">${button('moment', Math.max(0, gate.when - 1), '前一步')}${button('moment', gate.when, '跳到条件齐备')}</div><h3>本区安排</h3>${chosen.map((a) => button('moment', index(a[0]), `第 ${index(a[0])} 步　${a[1]}`, at === index(a[0]))).join('')}<small>按本例入口规则检查，不推定整区开放。重复到访各自保留。</small>`,
      'lead',
    )
  }
  const time = () =>
    `<div class="line"><h3>回放到第 ${at} / ${actions.length} 步</h3><span class="gold">${at ? actions[at - 1][1] : '从零开始'}</span></div><div><div class="bars">${actions.map((_, i) => `<span class="${i + 1 === at ? 'at' : i < at ? 'done' : ''}"></span>`).join('')}</div><input aria-label="回放步骤" type="range" min="0" max="${actions.length}" value="${at}" /></div>`
  const visits = () => {
    const rows = []
    for (const [k, name, p] of actions) {
      if (rows.at(-1)?.place !== p) rows.push({ place: p, first: index(k), last: index(k), items: [] })
      const row = rows.at(-1)
      row.items.push(name)
      row.last = index(k)
    }
    return `<div class="vline">${rows.map((v, i) => button('visit', v.first, `<i class="pin"></i><div class="fill"><b>${v.place}${rows.slice(0, i).some((x) => x.place === v.place) ? ' · 再访' : ''}</b><small>${v.items.join('、')}</small></div><small>${v.first === v.last ? v.first : v.first + '–' + v.last}</small>`, at >= v.first && at <= v.last, 'station')).join('')}</div>`
  }
  const supply = () =>
    note(
      `<strong>第 1、2 步之间　·　月隐 +${d.lv}</strong>${road ? '盖利德 · 瑟利亚结晶坑道取石 [4] → ' : ''}湖区 · 找伊吉购买并强化　<span class="${balance < 0 ? 'bad' : 'good'}">${early}</span>`,
    )
  const region = () =>
    er
      ? `<div class="pair">${card('按行程看每次到访', supply() + visits())}<div class="stack follow">${card('什么时候可以去？', time() + focusGate())}${gateView()}${jump(1, '回去调整路线')}</div></div>`
      : `<div class="pair">${card(g.tabs[2], phases())}${generalPlace()}</div>`
  const goalMini = () => card('本轮目标', `<p>${g.quote}</p>${opts}${toggle}${counts}<p>${diff}</p>`)
  const path = () =>
    card(
      er ? '周目路线' : g.tabs[1],
      phases() +
        `<p>${g.advice[spot]}</p>` +
        (er ? tasks(actions.slice(bounds[spot], bounds[spot + 1])) : ''),
    )
  const content =
    layout === 0
      ? tab === 0
        ? `<div class="pair">${brief()}${summary()}</div>`
        : tab === 1
          ? `<div class="pair">${path()}<div class="stack">${fork()}${upgrade()}${jump(2, '查看' + g.tabs[2])}</div></div>`
          : region()
      : layout === 1
        ? `<div class="board">${goalMini()}<div class="stack">${path()}${upgrade()}</div><div class="stack">${er ? card('地区对照', time() + focusGate()) + gateView() : generalPlace()}</div></div>`
        : `<div class="stages"><div class="stack">${card('阶段', g.stages.map((s, i) => button('phase', i, `<em>0${i + 1}</em><div>${s}<small>${er ? `第 ${bounds[i] + 1}–${bounds[i + 1]} 步` : g.marks[i]}</small></div>`, spot === i, 'stage')).join(''))}${goalMini()}</div><div class="stack">${station()}${(!er ? spot === 2 : spot === 0) ? upgrade() : spot === 1 ? fork() : card('本阶段复核', er ? (spot === 2 ? note(d.extra ? '已排护符，安排在交刀之前。' : '没有追踪护符，交刀后窗口会关闭。') : note('以修复法环为样例。群星结局仍需单独确认。')) : note(g.setting + ' · ' + g.controls[ctl]))}</div><div class="stack">${er ? (spot === 0 ? card('开局取材', supply()) : gateView()) : generalPlace()}${button('phase', (spot + 1) % 4, spot === 3 ? '回看开局' : '下一阶段　→')}</div></div>`
  const title =
    layout === 0 ? [g.plan, g.tabs[1], g.tabs[2]][tab] : layout === 1 ? g.plan : g.stages[spot]
  const subtitle =
    layout !== 0
      ? ideas[layout]
      : [
          '先确认哪些必须达成，哪些可以让步。',
          er ? '调整路线和强化预算，地区行程同步更新。' : '调整优先级，查看同一份计划的变化。',
          er ? '拖动进度或点一个地区，比较入口条件和计划到访。' : '点一个阶段，查看对应行动和检查点。',
        ][tab]
  const brand =
    layout === 0 ? [g.title, g.plan] : layout === 1 ? ['Game Planner', g.title] : [g.plan, g.title]
  app.innerHTML = `<div class="review"><strong>交互草图</strong>${choice('layout', layoutNames, layout, 'switch')}<select aria-label="示例游戏">${games.map((x, i) => `<option value="${i}" ${i === game ? 'selected' : ''}>${x.name}</option>`).join('')}</select>${button('reset', 0, '重置示例', undefined, 'reset')}</div>
 <header class="mast"><div class="brand"><span class="glyph">✧</span><div><strong>${brand[0]}</strong><small>${brand[1]}</small></div></div>${layout === 0 ? nav : `<span class="dim">${g.tabs.join('　／　')}</span>`}<span role="status" class="save ${saved ? 'good' : 'bad'}">${saved ? '已存本机' : '仅此页有效'}</span></header>
 <article class="sheet"><div class="line intro"><div><h1>${title}</h1><p>${subtitle}</p></div>${layout === 0 && tab > 0 ? counts : ''}</div>${content}
 <div class="foot"><span>${er ? 'base-3 规则样例 · 仅比较两个入口，战斗按进度节点计，采购和取材另列。未做全局最优或补丁实测。' : '跨游戏界面示意 · 使用假设数据，不提供实际配装或征服建议。'}</span><span>三个方案共用本游戏的示例草稿，与正式计划隔离。</span></div></article>`
}

function commit(top = false) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    saved = true
  } catch {
    saved = false
  }
  render()
  if (top) scrollTo(0, 0)
}
function play(n, visit = false) {
  const d = state.drafts[0]
  const r = sample.routes[(d.extra ? 2 : 0) + d.pick]
  const item = r.actions[n - 1]
  d.cursor = item ? item[0] : 'start'
  if (visit && item) {
    const gate = r.gates.findIndex((g) => g.region === item[2])
    if (gate >= 0) d.gate = gate
    d.place = gate < 0 ? item[2] : ''
  }
}
app.addEventListener('click', (e) => {
  const el = e.target.closest('button[data-set]')
  if (!el) return
  const { set } = el.dataset,
    n = Number(el.dataset.n)
  const d = state.drafts[state.game]
  if (set === 'layout') {
    state.layout = n
    if (n === 2) {
      d.gate = [0, 0, 2, 3][d.phase]
      d.place = ''
    }
  }
  if (set === 'goto' || set === 'tab') {
    if (d.tab === 2 && n === 1 && state.game === 0) {
      const a = sample.routes[(d.extra ? 2 : 0) + d.pick].actions
      const i = a.findIndex((x) => x[0] === d.cursor)
      d.phase = ['joined', 'knife', 'sword', 'mend'].findIndex(
        (key) => a.findIndex((x) => x[0] === key) >= i,
      )
    }
    d.tab = n
  }
  if (set === 'reset') state.drafts[state.game] = blank()
  if (set === 'extra') d.extra = !!n
  if (set === 'equip') d.equip = n
  if (set === 'level') d.lv = n + 1
  if (set === 'gate') {
    d.gate = n
    d.place = ''
  }
  if (set === 'pick' || set === 'source') d[set] = n
  if (
    ['pick', 'extra'].includes(set) &&
    state.game === 0 &&
    !sample.routes[(d.extra ? 2 : 0) + d.pick].actions.some((a) => a[0] === d.cursor) &&
    d.cursor !== 'start'
  )
    d.cursor = 'grace'
  if (set === 'phase') {
    d.phase = n
    d.gate = [0, 0, 2, 3][n]
    d.place = ''
    d.cursor = ['veil', 'grace', 'sword', 'capital'][n]
  }
  if (set === 'moment' || set === 'visit') play(n, set === 'visit')
  commit(['goto', 'tab', 'reset', 'layout'].includes(set))
  if (set === 'visit' && innerWidth <= 860)
    document.querySelector('.follow')?.scrollIntoView({ block: 'start' })
  if (set === 'phase' && innerWidth <= 700 && state.layout === 2)
    document.querySelector('.stages > div:nth-child(2)')?.scrollIntoView({ block: 'start' })
  if (!['layout', 'tab', 'goto', 'visit', 'reset', 'phase'].includes(set))
    app.querySelector(`[data-set="${set}"][data-n="${n}"]`)?.focus({ preventScroll: true })
})
app.addEventListener('change', (e) => {
  if (e.target.matches('select')) {
    state.game = Number(e.target.value)
    commit(true)
  }
  if (e.target.matches('[type=range]')) {
    play(Number(e.target.value))
    commit()
    app.querySelector('[type=range]')?.focus({ preventScroll: true })
  }
})
commit()
