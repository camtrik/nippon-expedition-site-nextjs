// 把首页的星月罗盘示意图定格成静态 HTML，给工坊页出图用（nippon_expedition/art_source/workshop_page/build.py）。
// 出图和官网用同一个组件、同一份 styles/55-compass.css，盘面只在这一处定义。
//
//     pnpm tsx scripts/export-compass-dial.tsx zh|en [贴图目录 URL，默认 /compass/]
//
// 定格在第 6 回合：月相上弦，星针指天市，正在星月交辉；月针还没走到天市正上方，两根针分得开。
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { CompassDial } from '../components/CompassDial'
import { compass } from '../lib/content/home'
import { pick, type Locale } from '../lib/i18n'

const locale = (process.argv[2] ?? 'zh') as Locale
if (locale !== 'zh' && locale !== 'en') throw new Error(`语言只能是 zh 或 en：${locale}`)

const base = process.argv[3] ?? '/compass/'
const d = compass.dial
const labels = {
  stars: compass.stars.map((s) => pick(s, locale)),
  radiances: compass.radiances.map((r) => pick(r, locale)),
  moons: compass.moons.map((m) => pick(m, locale)),
  label: pick(d.label, locale),
  turn: pick(d.turn, locale),
  phase: pick(d.phase, locale),
  star: pick(d.star, locale),
  radiance: pick(d.radiance, locale),
  apart: pick(d.apart, locale),
  hint: pick(d.hint, locale),
  play: pick(d.play, locale),
  pause: pick(d.pause, locale),
}

process.stdout.write(renderToStaticMarkup(createElement(CompassDial, { labels, base, still: { count: 5, star: 1 } })))
