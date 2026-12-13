// 简介页的内容。一个文件一个区块，文件名就是键名——照旧站 sitegen/content.py 的约定。
// 区块的显示顺序不在这里，在 app/[locale]/page.tsx 里，照工坊页的分布排。
//
// ⚠️ content/home/_about.json 只有一条 _comment，没有内容，所以不在这份清单里。
import heroJson from '@/content/home/hero.json'
import overviewJson from '@/content/home/overview.json'
import admiralsJson from '@/content/home/admirals.json'
import companionsJson from '@/content/home/companions.json'
import genericJson from '@/content/home/generic.json'
import unitsJson from '@/content/home/units.json'
import victoryJson from '@/content/home/victory.json'
import compassJson from '@/content/home/compass.json'
import campaignJson from '@/content/home/campaign.json'
import compatJson from '@/content/home/compat.json'
import creditsJson from '@/content/home/credits.json'

import { Admirals, Campaign, Companions, Compass, Compat, Credits, Generic, Hero, Overview, Units, Victory } from './schema'

/** 校验失败时把是哪个文件说清楚——不然 Zod 的路径是从 items[3] 开始的，找不着北。 */
function parse<T>(name: string, schema: { parse: (v: unknown) => T }, raw: unknown): T {
  try {
    return schema.parse(raw)
  } catch (e) {
    throw new Error(`content/home/${name}.json 不合 schema：\n${(e as Error).message}`)
  }
}

export const hero = parse('hero', Hero, heroJson.hero)
export const overview = parse('overview', Overview, overviewJson.overview)
export const admirals = parse('admirals', Admirals, admiralsJson.admirals)
export const companions = parse('companions', Companions, companionsJson.companions)
export const generic = parse('generic', Generic, genericJson.generic)
export const units = parse('units', Units, unitsJson.units)
export const victory = parse('victory', Victory, victoryJson.victory)
export const compass = parse('compass', Compass, compassJson.compass)
export const campaign = parse('campaign', Campaign, campaignJson.campaign)
export const compat = parse('compat', Compat, compatJson.compat)
export const credits = parse('credits', Credits, creditsJson.credits)

/** 简介页人物的出场顺序：水师提督 → 远征同伴 → 通用领主与英雄。图鉴的人物排序也用它。 */
export const homeCharOrder = [
  ...new Set([...admirals.items, ...companions.items, ...generic.items].map((it) => it.slug)),
]
