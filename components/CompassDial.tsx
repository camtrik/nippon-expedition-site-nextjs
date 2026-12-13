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
import type { CSSProperties, ReactNode } from 'react'
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'

export type CompassDialLabels = {
  stars: string[] // 北、东、南、西
  radiances: string[] // 与各星交辉时的效果名，按星的顺序
  moons: string[] // 西北、东北、东南、西南
  label: string
  turn: string // 含 {n}
  phase: string
  star: string
  radiance: string // 含 {name}
  apart: string
  hint: string
  play: string
  pause: string
}

const STAR_KEYS = ['xuanming', 'tianshi', 'pojun', 'tianshu'] as const
const MOON_KEYS = ['new', 'first', 'full', 'last'] as const

/** 开场：月针在朔月区间第 2 回合，星针指天市——再走三步月相进入上弦，访客能看到一次交辉亮起来 */
const START = { count: 1, star: 1 }
const STEP_MS = 3000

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

/** 星名所在的圆：半径取在星位按钮内侧、月相内环外侧之间 */
const R_NAME = 186
/**
 * 一整圈的圆路径。顺时针的从正南起（西 25%、北 50%、东 75%），逆时针的从正北起（南 50%），
 * 这样每个名字都落在路径中段，居中时不会有半截跑到起点之前被截掉
 */
function arc(cw: boolean) {
  const y0 = cw ? C + R_NAME : C - R_NAME
  const sweep = cw ? 1 : 0
  return (
    `M ${C} ${y0} A ${R_NAME} ${R_NAME} 0 1 ${sweep} ${C} ${2 * C - y0} ` +
    `A ${R_NAME} ${R_NAME} 0 1 ${sweep} ${C - 0.01} ${y0}`
  )
}

/** 星针转到新方向时走最短的那一边，不整圈倒转 */
function nearest(from: number, to: number) {
  return from + ((((to - from) % 360) + 540) % 360) - 180
}

export function CompassDial({
  labels,
  still,
  base = '/compass/',
  children,
}: {
  labels: CompassDialLabels
  /** 盘旁的说明文字。给了就排成「左：说明 + 读数，右：盘面」，没给（工坊出图）就是盘面在上、读数在下 */
  children?: ReactNode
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
  const uid = useId().replace(/:/g, '')
  const lit = useRef<HTMLImageElement>(null)
  const litRaf = useRef(0)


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
  const step = count % 4 // 本相第几回合，0–3
  const moonAngle = -45 + 22.5 * count
  const radiant = star === phase
  const src = (name: string) => `${base}${name}.webp`

  /**
   * 换向时盘面「拓印光」闪一下，照游戏（cth_npex_smc_lit）与样机 flashLit：
   * 0.54 秒内一道光圈从盘心扩到盘沿把纹路刷亮，停到 0.9 秒，再在 1.5 秒时渐隐。
   */
  const flash = () => {
    const el = lit.current
    if (!el || reduced) return
    cancelAnimationFrame(litRaf.current)
    let t0 = -1 // 取第一帧的时间戳当起点
    const SHOW = 540
    const HOLD = 900
    const END = 1500
    const frame = (now: number) => {
      if (t0 < 0) t0 = now
      const dt = now - t0
      if (dt >= END) {
        el.style.opacity = '0'
        el.style.maskImage = ''
        return
      }
      if (dt < SHOW) {
        const p = dt / SHOW
        const r = 12 + 108 * (1 - (1 - p) * (1 - p))
        el.style.maskImage = `radial-gradient(circle at 50% 50%, #000 ${Math.max(0, r - 28)}%, rgba(0,0,0,.85) ${Math.max(0, r - 8)}%, transparent ${r}%)`
        el.style.opacity = (0.95 * Math.min(1, p * 2.6)).toFixed(3)
      } else if (dt < HOLD) {
        el.style.maskImage = ''
        el.style.opacity = (0.95 - 0.12 * ((dt - SHOW) / (HOLD - SHOW))).toFixed(3)
      } else {
        const k = (dt - HOLD) / (END - HOLD)
        el.style.opacity = (0.83 * (1 - k) * (1 - k)).toFixed(3)
      }
      litRaf.current = requestAnimationFrame(frame)
    }
    litRaf.current = requestAnimationFrame(frame)
  }
  useEffect(() => () => cancelAnimationFrame(litRaf.current), [])

  const pickStar = (s: number) => {
    if (s === star) return
    setStar(s)
    setStarAngle((a) => nearest(a, s * 90))
    flash()
  }

  const turnStar: CSSProperties = { transform: `rotate(${starAngle}deg)` }
  const whole = box(0, 0, DISC, DISC)

  return (
    <div className={`cd${radiant ? ' is-radiant' : ''}${still ? ' cd--still' : ''}`} ref={root}>
      {children && <div className="cd__copy">{children}</div>}

      <div className="cd__stage" role="group" aria-label={labels.label}>
        <img className="cd-layer cd-disc" src={src('disc')} alt="" style={whole} />
        <img className="cd-layer cd-lit" ref={lit} src={src('lit')} alt="" style={whole} />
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

        {/* 星名刻在盘沿内侧，顺着圆弧走，像罗盘盘面上本来就有的字：
            上半圈和左右用顺时针的圆，字头朝外；下半圈另用一条逆时针的圆，免得破军倒着写 */}
        <svg className="cd-layer cd-names" viewBox={`0 0 ${DISC} ${DISC}`} style={whole} aria-hidden="true">
          <defs>
            <path id={`${uid}-cw`} d={arc(true)} />
            <path id={`${uid}-ccw`} d={arc(false)} />
          </defs>
          {labels.stars.map((name, s) => {
            const down = s === 2
            const at = down ? 50 : [50, 75, 0, 25][s]
            return (
              <text key={s} className={`cd-name${s === star ? ' is-on' : ''}`} dominantBaseline="central">
                <textPath href={`#${uid}-${down ? 'ccw' : 'cw'}`} startOffset={`${at}%`} textAnchor="middle">
                  {name}
                </textPath>
              </text>
            )
          })}
        </svg>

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

      {/* 图注：回合与月相进度（游戏里的进度珠）一行，此刻交辉与否一行，交辉时带上效果名。
          星象在盘面上就看得到（亮起的星位和星名），不再重复 */}
      <div className="cd__caption">
        <p className="cd__when" aria-live="polite">
          <span>{labels.turn.replace('{n}', String(count + 1))}</span>
          <span className="cd__phase">
            <img src={src(`moon_${MOON_KEYS[phase]}`)} alt="" />
            {labels.moons[phase]}
          </span>
          <span className="cd__pips" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <img key={i} src={src(i < step ? 'pip_passed' : i === step ? 'pip_current' : 'pip_empty')} alt="" />
            ))}
          </span>
        </p>
        <p className="cd__state">{radiant ? labels.radiance.replace('{name}', labels.radiances[star]) : labels.apart}</p>
        {!still && (
          <p className="cd__controls">
            {labels.hint}
            <button type="button" className="cd__play" onClick={() => setChoice(!playing)}>
              {playing ? labels.pause : labels.play}
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
