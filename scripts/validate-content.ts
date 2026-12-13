// 单独校验 content/ 和 messages/ 的形状，不用等整个 next build。
// 构建时的护栏是 loader 本身——页面 await 它，schema 不过就构建失败；这个脚本只是快一点。
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { allChars, allUnits } from '../lib/content/codex'
import { compatPage } from '../lib/content/compat-page'
import { faq } from '../lib/content/faq'
import { lore } from '../lib/content/lore'
import { hero, overview, admirals, companions, generic, units, victory, compass, campaign, compat, credits } from '../lib/content/home'
import { latestReleased, mainReleases, submodReleases } from '../lib/content/releases'
import { inline } from '../lib/content/inline'
import { TAGS } from '../lib/content/schema'
import { routing } from '../i18n/routing'
import { pick } from '../lib/i18n'
import zh from '../messages/zh.json'
import en from '../messages/en.json'
import { checkCodex } from './check-codex'

const problems: string[] = []

// 把每一个双语字符串都过一遍行内解析器——JSON 里混进块级 Markdown 要在这里就炸，
// 而不是等某个页面正好渲染到那一条。
function sweep(node: unknown, path: string) {
  if (typeof node === 'string') return
  if (Array.isArray(node)) return node.forEach((v, i) => sweep(v, `${path}[${i}]`))
  if (!node || typeof node !== 'object') return
  const o = node as Record<string, unknown>
  const keys = Object.keys(o)
  if (keys.length === 2 && keys.includes('zh') && keys.includes('en') &&
      typeof o.zh === 'string' && typeof o.en === 'string') {
    for (const locale of routing.locales) {
      try { inline(o[locale] as string) } catch (e) { problems.push(`${path}.${locale}: ${(e as Error).message}`) }
    }
    return
  }
  for (const [k, v] of Object.entries(o)) if (k !== '_comment') sweep(v, `${path}.${k}`)
}

const home = { hero, overview, admirals, companions, generic, units, victory, compass, campaign, compat, credits }
sweep(home, 'home')
sweep(faq, 'faq')
sweep(lore, 'lore')
sweep(compatPage, 'compat')
for (const u of allUnits) sweep(u, `codex/units/${u.slug}`)
for (const c of allChars) sweep(c, `codex/chars/${c.slug}`)

for (const c of allChars.filter((entry) => entry.companion)) {
  if (!companions.items.some((entry) => entry.slug === c.slug)) problems.push(`codex/chars/${c.slug}: 缺少同伴章节`)
}
// 简介页人物区块引用的人物和兵牌外观都要在图鉴里
for (const it of [...admirals.items, ...generic.items]) {
  const c = allChars.find((entry) => entry.slug === it.slug)
  if (!c) problems.push(`home: ${it.slug} 不在图鉴里`)
  else if (!c.looks.some((l) => l.key === it.look)) problems.push(`home: ${it.slug} 没有外观 ${it.look}`)
}
// 附包 / 兼容包卡片的封面
for (const p of [...overview.packs, ...compat.packs]) {
  if (!existsSync(join(process.cwd(), `assets/packs/${p.cover}.webp`))) problems.push(`home: 缺少封面 assets/packs/${p.cover}.webp`)
}
for (const c of companions.items) {
  if (!allChars.some((entry) => entry.slug === c.slug && entry.companion)) problems.push(`home/companions: ${c.slug} 缺少图鉴羁绊`)
  if (new Set(c.chapters.map((chapter) => chapter.art)).size !== c.chapters.length) {
    problems.push(`home/companions/${c.slug}: 章节插画重复`)
  }
  for (const chapter of c.chapters) {
    const art = `assets/scenes/${chapter.art}.jpg`
    if (!existsSync(join(process.cwd(), art))) problems.push(`home/companions/${c.slug}: 缺少 ${art}`)
  }
}

// 图鉴：手写内容对不对得上 data/vanilla 与 assets/，生成物是不是最新
problems.push(...checkCodex())
try {
  execFileSync('pnpm', ['exec', 'tsx', 'scripts/export-codex.ts', '--check'], { stdio: 'pipe', shell: true })
} catch (e) {
  problems.push(String((e as { stderr?: Buffer }).stderr ?? e).trim())
}

// FAQ 的 slug 是永久公开契约（#q-<slug>），重复就等于有一条永远打不开
const slugs = faq.sections.flatMap((s) => s.items.map((i) => i.slug))
const dupes = slugs.filter((s, i) => slugs.indexOf(s) !== i)
if (dupes.length) problems.push(`faq: slug 重复 ${[...new Set(dupes)].join(', ')}`)

// ---- messages/ ---------------------------------------------------------------
// t() 的键名类型以 zh.json 为准（global.ts），所以中文缺键是编译错误；
// 英文那份 TS 管不到，这里比对两边的叶子路径，少一条、多一条都报。

function leaves(node: unknown, path = ''): string[] {
  if (typeof node === 'string') return [path]
  if (!node || typeof node !== 'object') { problems.push(`messages: ${path} 不是字符串也不是对象`); return [] }
  return Object.entries(node).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k))
}
const zhKeys = new Set(leaves(zh))
const enKeys = new Set(leaves(en))
for (const k of zhKeys) if (!enKeys.has(k)) problems.push(`messages/en.json: 缺 ${k}`)
for (const k of enKeys) if (!zhKeys.has(k)) problems.push(`messages/en.json: 多出 ${k}（zh.json 里没有）`)

// 每个可用的 tag 都要有显示名，否则页面上会露出 raw key
for (const tag of TAGS) {
  if (!zhKeys.has(`tagLabels.${tag}`)) problems.push(`messages: tag "${tag}" 在 tagLabels 里没有`)
}

if (!latestReleased) problems.push('releases: 没有一条同时带 version 和 date 的本体条目，「最新版本」印章会是空的')

if (problems.length) {
  console.error('✗ content 校验没过：\n' + problems.map((p) => '  · ' + p).join('\n'))
  process.exit(1)
}

console.log('✓ content 校验通过')
console.log(`  home ${Object.keys(home).length} 个区块 · 附包 ${overview.packs.length} 张卡 · 兼容包 ${compat.packs.length} 张卡`)
console.log(`  faq ${faq.sections.length} 类 ${slugs.length} 问`)
console.log(`  图鉴 兵种 ${allUnits.length} / 人物 ${allChars.length} · 背景故事 ${lore.chapters.length} 章 · 兼容性 ${compatPage.nodes.length} 个节点`)
console.log(`  releases 本体 ${mainReleases.length} 条 / 子 mod ${submodReleases.length} 条`)
console.log(`  messages ${zhKeys.size} 条，zh / en 键集合一致`)
console.log(`  最新版本 v${latestReleased!.version} · ${latestReleased!.date}`)
console.log(`  本体排序 ${mainReleases.map((r) => 'v' + r.version).join(' → ')}`)
console.log(`  子 mod 排序 ${submodReleases.map((r) => pick({ zh: r.title.zh ?? r.source, en: r.title.en ?? r.source }, 'zh') + '(' + r.sortDate + ')').join(' → ')}`)
