'use client'
/* eslint-disable @next/next/no-img-element -- 盘面是十几张按坐标叠放、会旋转的贴图，next/image 的包装层只会碍事 */

/**
 * 星月罗盘示意图。盘面、星针、月针、柔光、星位图标全是游戏里实装的贴图
 * （nippon_expedition/ui/skins/cth_npex_star_moon_compass/，转成 webp 放在 public/compass/），
 * 叠放坐标照游戏面板（star_and_moon_compass/tools/star_moon_compass/smc_twui.py 的 _add_disc / _add_dirs）。
 * 盘外的星名、回合状态和按钮走官网夜板的样式。
 *
 * 规则只留「星象可拨、月相自走、同一区间即交辉」：
 * 月针每回合顺时针走 22.5°，第 c 回合（从 0 数）指向 -45° + 22.5°·c，当前月相 = floor(c / 4) % 4；
 * 星针指向的星序号等于当前月相即星月交辉。星按北东南西、月相按西北东北东南西南排，同序号共振。
 *
 * 同一份组件也给工坊页出图：art_source/workshop_page/build.py 调 scripts/export-compass-dial.tsx，
 * 用 still 定格在交辉状态、base 换成本地路径渲染成静态 HTML。样式在 styles/55-compass.css。
 */
import type { CSSProperties } from 'react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

export type CompassDialLabels = {
  stars: string[] // 北、东、南、西
  moons: string[] // 西北、东北、东南、西南
  label: string
  turn: string // 含 {n}
  phase: string
  star: string
  radiance: string
  apart: string
  hint: string
  play: string
  pause: string
}

const STAR_KEYS = ['xuanming', 'tianshi', 'pojun', 'tianshu'] as const

/** 开场：月针在朔月区间第 2 回合，星针指天市——再走三步月相进入上弦，访客能看到一次交辉亮起来 */
const START = { count: 1, star: 1 }
const STEP_MS = 1800

// ---- 游戏面板坐标（盘面 486 见方，原点在盘面左上角）----
const DISC = 486
const C = DISC / 2
const RADIUS = 236 // 星位按钮圆心到盘心
const BTN = 63
const PAD = 40 // 四颗星位按钮伸出盘外，外框四周各留这么多
const FRAME = DISC + PAD * 2
/** 游戏里四个月相刻位的圆心（smc_assets.moon_slot_positions，盘面贴图上逐个实测） */
const MOON_SLOTS = [
  [155.66, 153.85],
  [329.44, 155.66],
  [328.08, 329.89],
  [154.3, 330.79],
]
const STAR_DIR = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]

/** 盘面坐标 → 外框百分比，外框随容器缩放 */
const pct = (v: number) => `${+((v / FRAME) * 100).toFixed(4)}%`
const box = (x: number, y: number, w: number, h: number): CSSProperties => ({
  left: pct(x + PAD),
  top: pct(y + PAD),
  width: pct(w),
  height: pct(h),
})

const REDUCED = '(prefers-reduced-motion: reduce)'
function subscribeReduced(cb: () => void) {
  const mq = window.matchMedia(REDUCED)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}
const readReduced = () => window.matchMedia(REDUCED).matches

/** 星针转到新方向时走最短的那一边，不整圈倒转 */
function nearest(from: number, to: number) {
  return from + ((((to - from) % 360) + 540) % 360) - 180
}

export function CompassDial({
  labels,
  still,
  base = '/compass/',
}: {
  labels: CompassDialLabels
  /** 定格（工坊出图）：不出控件，不走针 */
  still?: { count: number; star: number }
  /** 贴图目录。工坊出图时换成本地 file:// 路径 */
  base?: string
}) {
  const init = still ?? START
  const [count, setCount] = useState(init.count)
  const [star, setStar] = useState(init.star)
  const [starAngle, setStarAngle] = useState(init.star * 90)
  // null = 还没按过播放 / 暂停：默认走针，系统设了「减少动态效果」就默认停着，留给访客自己按
  const [choice, setChoice] = useState<boolean | null>(null)
  const reduced = useSyncExternalStore(subscribeReduced, readReduced, () => false)
  const playing = !still && (choice ?? !reduced)
  const [visible, setVisible] = useState(false)
  const root = useRef<HTMLDivElement>(null)


  // 只在看得见的时候走针
  useEffect(() => {
    if (still || !root.current) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 })
    io.observe(root.current)
    return () => io.disconnect()
  }, [still])

  useEffect(() => {
    if (still || !playing || !visible) return
    const id = window.setInterval(() => setCount((c) => c + 1), STEP_MS)
    return () => window.clearInterval(id)
  }, [still, playing, visible])

  const phase = Math.floor(count / 4) % 4
  const moonAngle = -45 + 22.5 * count
  const radiant = star === phase
  const src = (name: string) => `${base}${name}.webp`

  const pickStar = (s: number) => {
    setStar(s)
    setStarAngle((a) => nearest(a, s * 90))
  }

  const turnStar: CSSProperties = { transform: `rotate(${starAngle}deg)` }
  const whole = box(0, 0, DISC, DISC)

  return (
    <div className={`cd${radiant ? ' is-radiant' : ''}${still ? ' cd--still' : ''}`} ref={root}>
      <div className="cd__stage" role="group" aria-label={labels.label}>
        <img className="cd-layer cd-disc" src={src('disc')} alt="" style={whole} />
        {/* 星针所指的一格亮一片柔光，月针走进来再叠一层金白的；两张都以正北为准，跟着星针转 */}
        <img className="cd-layer cd-glow" src={src('glow')} alt="" style={{ ...whole, ...turnStar }} />
        <img className="cd-layer cd-glow cd-glow--res" src={src('glow_res')} alt="" style={{ ...whole, ...turnStar }} />
        {MOON_SLOTS.map(([x, y], i) => (
          <img
            key={i}
            className={`cd-layer cd-moon${i === phase ? ' is-now' : ''}`}
            src={src(i === phase ? 'moon_glow' : 'moon_dim')}
            alt=""
            style={box(x - 25, y - 25, 50, 50)}
          />
        ))}
        <img className="cd-layer cd-beam" src={src('beam')} alt="" style={{ ...whole, ...turnStar }} />
        <img className="cd-layer cd-hand" src={src('star_hand')} alt="" style={{ ...box(67, 67, 352, 352), ...turnStar }} />
        {/* 月针贴图本身朝西北（朔月第 1 步），所以再转 moonAngle + 45° */}
        <img
          className="cd-layer cd-hand cd-hand--moon"
          src={src('moon_hand_00')}
          alt=""
          style={{ ...box(111, 111, 264, 264), transform: `rotate(${moonAngle + 45}deg)` }}
        />
        <img className="cd-layer" src={src('star_center')} alt="" style={box(215, 215, 56, 56)} />

        {STAR_KEYS.map((key, s) => {
          const [dx, dy] = STAR_DIR[s]
          const style = box(C + dx * RADIUS - BTN / 2, C + dy * RADIUS - BTN / 2, BTN, BTN)
          const inner = (
            <>
              <img
                className="cd-star__bg"
                src={src(s === star ? 'button_round_large_selected' : 'button_round_large_active')}
                alt=""
              />
              <img className="cd-star__icon" src={src(`star_${key}_btn`)} alt="" />
              <span className="cd-star__name">{labels.stars[s]}</span>
            </>
          )
          return still ? (
            <span key={key} className={`cd-star${s === star ? ' is-on' : ''}`} style={style}>
              {inner}
            </span>
          ) : (
            <button
              key={key}
              type="button"
              className={`cd-star${s === star ? ' is-on' : ''}`}
              style={style}
              aria-label={labels.stars[s]}
              aria-pressed={s === star}
              onClick={() => pickStar(s)}
            >
              {inner}
            </button>
          )
        })}
      </div>

      <div className="cd__status" aria-live="polite">
        <p className="cd__turn">
          {labels.turn.replace('{n}', String(count + 1))}
          <span className="cd__sep" aria-hidden="true">·</span>
          {labels.phase} {labels.moons[phase]}
          <span className="cd__sep" aria-hidden="true">·</span>
          {labels.star} {labels.stars[star]}
        </p>
        <p className="cd__state">{radiant ? labels.radiance : labels.apart}</p>
      </div>

      {!still && (
        <div className="cd__controls">
          <span className="cd__hint">{labels.hint}</span>
          <button type="button" className="cd__play" onClick={() => setChoice(!playing)}>
            {playing ? labels.pause : labels.play}
          </button>
        </div>
      )}
    </div>
  )
}
