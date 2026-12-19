import type { Metadata } from 'next'
import { useLocale, useTranslations } from 'next-intl'
import Image from 'next/image'
import type { ReactNode } from 'react'

import harbour from '@/assets/site/harbour-1800.webp'
import mon from '@/assets/site/mon.webp'
import { ArtCard, PackCover, Portrait } from '@/components/art'
import { CompassDial } from '@/components/CompassDial'
import { Segs } from '@/components/Seg'
import { VictoryRoutes } from '@/components/VictoryRoutes'
import { Link } from '@/i18n/navigation'
import { admirals, campaign, companions, compass, compat, credits, generic, hero, overview, units, victory } from '@/lib/content/home'
import { charBySlug } from '@/lib/content/codex'
import { inline } from '@/lib/content/inline'
import type { Bi, PackCardData } from '@/lib/content/schema'
import { latestReleased } from '@/lib/content/releases'
import { pick, type Locale } from '@/lib/i18n'
import { buildMetadata } from '@/lib/metadata'

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata('overview')
}

// 区块的分布照工坊页（nippon_expedition/steam_description_*.txt 与 art_source/workshop_page/build.py）：
// 简介 → 水师提督 → 远征同伴 → 星月罗盘（夜板）→ 通用领主与英雄 → 兵种 → 胜利目标（夜板）→ 战役调整 → 兼容子 mod → 鸣谢。
// 语言不走 props：每个区块自己 useLocale() 读内容、useTranslations() 读词表。
export default function HomePage() {
  const locale = useLocale()

  return (
    <>
      <Hero />

      <Band id="overview" title={pick(overview.title, locale)}>
        <Overview />
      </Band>
      <Band id="admirals" title={pick(admirals.title, locale)}>
        <Admirals />
      </Band>
      <Band id="companions" title={pick(companions.title, locale)}>
        <Companions />
      </Band>
      {/* 夜板：派系机制。插在一长串日板中间，正好把人物和兵种隔开 */}
      <Compass />

      <Band id="generic" title={pick(generic.title, locale)}>
        <Generic />
      </Band>
      <Band id="units" title={pick(units.title, locale)}>
        <Units />
      </Band>

      {/* 夜板：战役自己的故事，和它转折的那个分叉 */}
      <Victory />

      <Band id="campaign" title={pick(campaign.title, locale)}>
        <Campaign />
      </Band>
      <Band id="compat" title={pick(compat.title, locale)}>
        <Compat />
      </Band>
      <Band id="credits" title={pick(credits.title, locale)}>
        <Credits />
      </Band>
    </>
  )
}

/**
 * 左栏标题 + 右栏内容。id 就是分享锚点。
 * data-anchor 让 HashSync 在滚到这里时把地址栏改成 #id。
 */
function Band({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="band" id={id} data-anchor>
      <div className="measure rail">
        <div className="rail__head">
          <h2 className="rail__title">{title}</h2>
        </div>
        <div className="rail__body">{children}</div>
      </div>
    </section>
  )
}

/** 图鉴里的称号：中文加『』（同工坊页），英文原样 */
function epithetText(ep: Bi | undefined, locale: Locale, brackets = true) {
  if (!ep) return ''
  const s = pick(ep, locale)
  return locale === 'zh' && brackets ? `『${s}』` : s
}

function Hero() {
  const locale = useLocale()
  const t = useTranslations()
  const note = pick(hero.note, locale)
  return (
    <section className="hero">
      <Image className="hero__art" src={harbour} alt={pick(hero.art_alt, locale)} priority sizes="100vw" />
      <div className="hero__scrim" />
      <div className="measure hero__inner">
        <Image className="hero__crest" src={mon} alt={pick(hero.crest_alt, locale)} width={64} height={64} priority />
        <p className="eyebrow hero__eyebrow">{pick(hero.eyebrow, locale)}</p>
        <h1 className="hero__title">
          {/* 字标是拉丁字面量，中英两版共用一份 */}
          <span className="hero__wordmark">{hero.wordmark}</span>
          <span className="hero__name">{pick(hero.name, locale)}</span>
        </h1>
        <p className="hero__premise">{pick(hero.premise, locale)}</p>
        {/* 中文那份是空串，所以只有英文页会出现这句 */}
        {note && <p className="hero__disclaimer">{note}</p>}

        <div className="hero__actions">
          <p className="eyebrow hero__actions-label">{t('heroActionsLabel')}</p>
          <div className="hero__buttons">
            <a className="cta" href={t('workshopUrl')} target="_blank" rel="noopener">
              {t('subscribe')}
            </a>
            <Link className="cta cta--ghost" href="/lore">
              {t('nav.lore')}
            </Link>
            <Link className="cta cta--ghost" href="/codex">
              {t('nav.codex')}
            </Link>
          </div>
        </div>

        {/* 版本号来自 latestReleased()，不硬编码 */}
        {latestReleased && (
          <Link className="hero__latest" href="/changelog">
            <span>{t('latest')}</span>
            <strong>
              v{latestReleased.version} · {latestReleased.date}
            </strong>
            <span className="hero__latest-more">{t('nav.log')} →</span>
          </Link>
        )}
      </div>
    </section>
  )
}

/**
 * 工坊封面陈列：封面在上，标签、名字、一句说明在下，新开工坊页。不加卡框，封面直接立在纸面上。
 * 整张可点靠名字链接的 ::after 铺满——说明里自己也可能带链接（星月罗盘的英文附包），
 * 整张卡写成 <a> 就成了 a 套 a。
 */
function PackShelf({ packs }: { packs: readonly PackCardData[] }) {
  const locale = useLocale()
  return (
    <ul className="shelf">
      {packs
        .filter((p) => !p.only || p.only === locale)
        .map((p) => (
          <li className="plate" key={p.url}>
            <div className="plate__cover">
              <PackCover cover={p.cover} sizes="(max-width: 560px) 45vw, 170px" />
            </div>
            <div className="plate__label">
              <span className="plate__tag">{pick(p.tag, locale)}</span>
              <a className="plate__name" href={p.url} target="_blank" rel="noopener">
                {pick(p.name, locale)}
              </a>
              <p className="plate__note">
                <Segs segs={inline(pick(p.note, locale)).segs} />
              </p>
            </div>
          </li>
        ))}
    </ul>
  )
}

function Overview() {
  const locale = useLocale()
  return (
    <>
      <ul className="overview__plain">
        {overview.items.map((item, i) => (
          <li key={i}>
            <Segs segs={inline(pick(item, locale)).segs} />
          </li>
        ))}
      </ul>
      <p className="eyebrow eyebrow--rule overview__packs-label">{pick(overview.packs_label, locale)}</p>
      <p className="shelf__group">{pick(overview.groups.required, locale)}</p>
      <PackShelf packs={overview.packs.filter((p) => p.tone === 'required')} />
      <p className="shelf__group">{pick(overview.groups.optional, locale)}</p>
      <PackShelf packs={overview.packs.filter((p) => p.tone !== 'required')} />
    </>
  )
}

function Admirals() {
  const locale = useLocale()
  return (
    <>
      <p className="band__lede">
        <Segs segs={inline(pick(admirals.lede, locale)).segs} />
      </p>
      <ul className="admirals">
        {admirals.items.map((it) => {
          const c = charBySlug(it.slug)!
          const name = it.name ?? c.name
          // 三席水师提督的「先登 / 炮令 / 驭潮」是席位名，不是称号，不加『』
          const ep = it.epithet ? epithetText(it.epithet, locale, false) : epithetText(c.epithet, locale)
          return (
            <li key={it.look}>
              <ArtCard
                kind="chars"
                slug={it.look}
                name={pick(name, locale)}
                href={`/chars/${it.slug}`}
                sub={ep ? [ep] : []}
              />
              <div className="admiral__lead">
                <p className="eyebrow">{pick(admirals.lead_label, locale)}</p>
                <p className="admiral__lead-value">{pick(it.lead, locale)}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** 人物行：兵牌在左，定位 / 名字 / 称号 / 简介在右（工坊页「远征同伴」「通用领主与英雄」的排法） */
function Person({
  slug,
  look,
  rank,
  children,
}: {
  slug: string
  look: string
  rank?: Bi
  children?: ReactNode
}) {
  const locale = useLocale()
  const c = charBySlug(slug)!
  const ep = epithetText(c.epithet, locale)
  const legendary = c.rank === 'legendary-lord' || c.rank === 'legendary-hero'
  return (
    <li className="person">
      <Portrait look={look} href={`/chars/${slug}`} />
      <div className="person__copy">
        <p className={`eyebrow person__rank${legendary ? ' person__rank--legendary' : ''}`}>
          {pick(rank ?? c.rankLabel, locale)}
        </p>
        <h3 className="person__name">
          <Link href={`/chars/${slug}`}>{pick(c.name, locale)}</Link>
        </h3>
        {ep && <p className="person__epithet">{ep}</p>}
        <p className="person__desc">{pick(c.desc, locale)}</p>
        {children}
      </div>
    </li>
  )
}

function Companions() {
  const locale = useLocale()
  const numerals = companions.numerals[locale]
  return (
    <>
      <p className="band__lede">{pick(companions.lede, locale)}</p>

      <div className="bond">
        <p className="eyebrow bond__label">{pick(companions.tiers_label, locale)}</p>
        <p className="bond__tiers">
          {companions.tiers.map((t, i) => (
            <span key={i}>
              {i > 0 && <span className="bond__arrow"> → </span>}
              {pick(t, locale)}
            </span>
          ))}
        </p>
        <ul className="dots bond__notes">
          {companions.notes.map((n, i) => (
            <li key={i}>
              <Segs segs={inline(pick(n, locale)).segs} />
            </li>
          ))}
        </ul>
      </div>

      <ul className="people">
        {companions.items.map((it) => (
          <Person key={it.slug} slug={it.slug} look={charBySlug(it.slug)!.looks[0].key} rank={it.rank}>
            <p className="eyebrow person__chapters-label">{pick(companions.chapters_label, locale)}</p>
            <ol className="chapters">
              {it.chapters.map((ch, i) => (
                <li key={i}>
                  <span className="chapters__num">{numerals[i] ?? String(i + 1)}</span>
                  <span>{pick(ch.title, locale)}</span>
                </li>
              ))}
            </ol>
          </Person>
        ))}
      </ul>
    </>
  )
}

function Generic() {
  return (
    <ul className="people">
      {generic.items.map((it) => (
        <Person key={it.slug} slug={it.slug} look={it.look} />
      ))}
    </ul>
  )
}

function Units() {
  const locale = useLocale()
  const t = useTranslations()
  const sides = (['cathay', 'nippon'] as const).map((side) => ({
    side,
    groups: units.groups.filter((g) => g.side === side),
  }))
  return (
    <>
      {sides.map(({ side, groups }) => (
        <div className="unit-side" key={side}>
          <p className="unit-side__head">
            <span className="unit-side__name">{pick(units.sides[side], locale)}</span>
            <span className="unit-side__count">{groups.reduce((n, g) => n + g.items.length, 0)}</span>
            <span className="unit-side__rule" aria-hidden="true" />
          </p>
          {groups.map((group) => (
            <div className="unit-group" key={group.name.zh}>
              <p className="eyebrow">{pick(group.name, locale)}</p>
              <ul className="units">
                {group.items.map((u) => (
                  <li key={u.slug}>
                    <ArtCard kind="units" slug={u.slug} name={pick(u.name, locale)} href={`/units/${u.slug}`} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}
      <p className="band__tail">
        {pick(units.codex_note.before, locale)}
        <Link href="/codex">{t('nav.codex')}</Link>
        {pick(units.codex_note.after, locale)}
      </p>
    </>
  )
}

function Victory() {
  const locale = useLocale()
  return (
    <section className="band plate--night" id="victory" data-anchor>
      <div className="measure rail">
        <div className="rail__head">
          <h2 className="rail__title">{pick(victory.title, locale)}</h2>
        </div>
        <div className="rail__body">
          <VictoryRoutes />
        </div>
      </div>
    </section>
  )
}

/** 星月罗盘：左边作者定的那两段话和盘面读数，右边可以拨的示意图 */
function Compass() {
  const locale = useLocale()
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
  return (
    <section className="band plate--night" id="compass" data-anchor>
      <div className="measure rail">
        <div className="rail__head">
          <h2 className="rail__title">{pick(compass.title, locale)}</h2>
        </div>
        <div className="rail__body compass">
          <CompassDial labels={labels}>
            {compass.body.map((p, i) => (
              <p key={i}>
                <Segs segs={inline(pick(p, locale)).segs} />
              </p>
            ))}
          </CompassDial>
        </div>
      </div>
    </section>
  )
}

function Campaign() {
  const locale = useLocale()
  const { ai, relocations } = campaign
  return (
    <>
      <p className="band__lede">{pick(ai.lede, locale)}</p>
      <ul className="dots">
        {ai.items.map((item, i) => (
          <li key={i}>
            <Segs segs={inline(pick(item, locale)).segs} />
          </li>
        ))}
      </ul>
      {/* 「句子—链接—句子」是内容里手工拆开的，保持原样拼回去 */}
      <p className="band__tail">
        {pick(ai.more, locale)}
        <a href={ai.more_link.url} target="_blank" rel="noopener">
          {pick(ai.more_link.label, locale)}
        </a>
        {pick(ai.more_tail, locale)}
      </p>

      <p className="band__lede campaign__reloc-lede">{pick(relocations.lede, locale)}</p>
      <div className="table-scroll">
        <table className="reloc">
          <thead>
            <tr>
              <th scope="col">{pick(relocations.head.lord, locale)}</th>
              <th scope="col">{pick(relocations.head.dest, locale)}</th>
            </tr>
          </thead>
          <tbody>
            {relocations.rows.map((r, i) => (
              <tr key={i}>
                <th scope="row">{pick(r.lord, locale)}</th>
                <td>{pick(r.dest, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function Compat() {
  const locale = useLocale()
  return (
    <>
      <p className="band__lede">{pick(compat.lede, locale)}</p>
      <PackShelf packs={compat.packs} />
      {compat.langs && (
        <>
          <p className="shelf__group">{pick(compat.langs.title, locale)}</p>
          <PackShelf packs={compat.langs.packs} />
        </>
      )}
      <Link className="units__more" href="/compat">
        {pick(compat.more, locale)} →
      </Link>
    </>
  )
}

function Credits() {
  const locale = useLocale()
  const { donate } = credits
  return (
    <>
      <p className="band__lede">{pick(credits.lede, locale)}</p>
      <ul className="credits__list">
        {credits.items.map((c) => (
          <li key={c.url}>
            <a href={c.url} target="_blank" rel="noopener">
              {pick(c.label, locale)} ↗
            </a>
          </li>
        ))}
      </ul>
      <p className="band__tail">
        <Segs segs={inline(pick(credits.tail, locale)).segs} />
      </p>

      <div className="donate">
        <div className="donate__copy">
          <p className="donate__label">{pick(donate.label, locale)}</p>
          <p className="donate__note">{pick(donate.note, locale)}</p>
        </div>
        <div className="donate__buttons">
          {donate.items.map((d) => (
            <a className="cta" key={d.url} href={d.url} target="_blank" rel="noopener">
              {pick(d.label, locale)} ↗
            </a>
          ))}
        </div>
      </div>
    </>
  )
}
