// Only parse data. The calculator's .js asset is a JSON document, never executable input.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { reference } from '../docs/p3/checks.mjs'
export const calc = 'ThomasJClark/elden-ring-weapon-calculator'
export const lists = 'RoundtableHold/roundtablehold.github.io'
export const weaponRevision = '3539d87e446f3b9d5b94157f8a2023e28ffea7d2'
export const listRevision = '94e3d6db37b51db0b68665dda45b8f3d88d6c52b'
export const sourceFiles = {
  weapons: calc + '/' + weaponRevision + '/public/regulation-vanilla-v1.17.js',
  ...Object.fromEntries(
    ['flasks', 'talismans', 'ancient_dragon_smithing_stones', 'memory_stones_talisman_pouches'].map(
      (f) => [f, lists + '/' + listRevision + '/data/checklists/' + f + '.yaml'],
    ),
  ),
}
export const weapons = {
  sword: ['Dark Moon Greatsword', 16, 11, 38],
  veil: ['Moonveil', 12, 18, 23],
  uchi: ['Uchigatana', 11, 15, 0],
  glaive: ['Nightrider Glaive', 26, 10],
}
export const talismans = {
  starscourge: ['5_9', 'Starscourge Heirloom', 5],
  prosthesis: ['5_4', 'Prosthesis-Wearer Heirloom', 5],
  stargazer: ['4_8', 'Stargazer Heirloom', 5],
  radagon: ['1_6', "Radagon's Scarseal", 3],
  'radagon-sore': ['5_5', "Radagon's Soreseal", 5],
  marika: ['13_2', "Marika's Scarseal", 3],
  'marika-sore': ['10_4', "Marika's Soreseal", 5],
}
// Mappings, not upstream checklist text. Two pairs share a tree.
export const flaskIds = {
  stormgate: [3],
  shack: [4],
  haight: [5],
  'morne-road': [1],
  town: [9],
  gate: [10],
  parlor: [11],
  manor: [12],
  ravine: [13],
  'caelid-road': [14],
  'sellia-stairs': [15],
  sanctum: [16],
  hill: [18],
  junction: [19],
  'minor-altus': [20],
  windmill: [21],
  seethewater: [29],
  iniquity: [30],
  outer: [22, 23],
  'outer-north': [24, 25],
  rampart: [27],
  forbidden: [31],
  'forge-foot': [33],
  valley: [34],
  'temple-lift': [37],
  'temple-roof': [38],
  woods: [39],
  eternal: [41],
}
export const tearIds = {
  callu: 1,
  pilgrimage: 2,
  fourth: 3,
  third: 4,
  irith: 5,
  bellum: 6,
  inhibition: 7,
  plague: 8,
  second: 9,
  stormcaller: 10,
  repose: 11,
  first: 12,
}
export const ancientIds = {
  ...Object.fromEntries(
    [1, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 19, 20, 21].map((k) => ['ancient-' + k, k]),
  ),
  repose: 2,
  'yelough-ancient': 5,
  'mohg-ancient': 14,
  'halig-ancient': 17,
  'farum-gazebo': 18,
}

function records(body) {
  const rows = new Map()
  for (const block of body
    .replaceAll('\r', '')
    .split(/^\s*- id: /m)
    .slice(1)) {
    const key = block.match(/^"([\d_]+)"/)?.[1]
    if (!key) continue
    assert.ok(!rows.has(key), 'duplicate source ID ' + key)
    rows.set(key, block.match(/^\s*data: (.+)$/m)?.[1] ?? '')
  }
  return (key) => {
    assert.ok(rows.get(String(key)), 'missing checklist entry ' + key)
    return rows.get(String(key))
  }
}

export function compareSources(files, local = reference()) {
  const raw = JSON.parse(files.weapons)
  assert.ok(Array.isArray(raw.weapons))
  const observed = {}
  for (const [id, [name, ...stats]] of Object.entries(weapons)) {
    const matches = raw.weapons.filter((w) => w.name === name)
    assert.equal(matches.length, 1, name)
    const needs = matches[0].requirements
    assert.ok(needs && Object.hasOwn(needs, 'str') && Object.hasOwn(needs, 'dex'))
    stats.forEach((_, i) => {
      const k = ['str', 'dex', 'int'][i]
      observed[id + '.' + k] = needs[k] ?? 0
    })
  }
  const talisman = records(files.talismans)
  for (const [id, [key, name]] of Object.entries(talismans)) {
    const text = talisman(key)
    assert.ok(text.includes(name), name)
    observed['talisman.' + id + '.bonus'] = Number(text.match(/by (\d+)\b/i)?.[1])
  }
  const flask = records(files.flasks)
  const used = new Set()
  for (const [id, keys] of Object.entries(flaskIds)) {
    for (const k of keys) {
      assert.ok(!used.has(k), 'duplicate seed ' + k)
      used.add(k)
      flask('1_' + k)
    }
    observed['site.' + id + '.seeds'] = keys.length
  }
  for (const [id, k] of Object.entries(tearIds)) {
    assert.match(flask('2_' + k), /Church/i)
    observed['site.' + id + '.tears'] = 1
  }
  const ancient = records(files.ancient_dragon_smithing_stones)
  for (const [id, k] of Object.entries(ancientIds)) {
    ancient(k)
    observed['site.' + id + '.count'] = 1
  }
  const pouch = records(files.memory_stones_talisman_pouches)
  for (const [id, key] of [
    ['1_2', 'Margit'],
    ['1_3', 'Enia'],
    ['1_4', 'Godfrey'],
  ])
    assert.ok(pouch(id).includes(key))
  const diffs = Object.keys(observed)
    .filter((k) => !Number.isInteger(observed[k]) || local[k] !== observed[k])
    .map((k) => ({ key: k, local: local[k], upstream: observed[k] }))
  return { numericFields: Object.keys(observed).length, seedRows: used.size, pouchEntries: 3, diffs }
}

async function readSource(path) {
  const url = 'https://raw.githubusercontent.com/' + path
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000) })
      if (response.ok) return await response.text()
      await response.body?.cancel()
      if (response.status < 500) throw new Error('HTTP ' + response.status)
      throw new TypeError('HTTP ' + response.status)
    } catch (error) {
      const transient = error instanceof TypeError || error.name === 'TimeoutError'
      if (!transient || attempt === 2) throw new Error('无法读取 ' + url, { cause: error })
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)))
    }
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const files = {}
  for (const [name, path] of Object.entries(sourceFiles)) files[name] = await readSource(path)
  const result = compareSources(files)
  console.log(JSON.stringify(result, null, 2))
  if (result.diffs.length) process.exitCode = 1
}
