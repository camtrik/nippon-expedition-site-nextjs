// 人物页。版式照设计稿 v.char（design/远征尼朋官网.dc.html:750-1003）：
// 左边高清兵牌（多套外观时下面一排卡片可切换，纯 CSS radio），右边位阶、称号、名字、短文、
// 身份、背景故事、分形态数值表、武器与坐骑；底下是特性 / 技能 / 部队属性三栏、
// 技能树（只列本 mod 原创的那几行，生成物）和远征同伴的四档羁绊。
import type { Metadata } from 'next'
import { useLocale, useTranslations } from 'next-intl'
import { getLocale } from 'next-intl/server'
import Image from 'next/image'
import type { StaticImageData } from 'next/image'
import { notFound } from 'next/navigation'
import { Fragment } from 'react'

import { altName, epithetText } from '@/components/CodexIndex'
import { loadCard, loadFull, SceneImage, SkillIcon } from '@/components/art'
import { Link } from '@/i18n/navigation'
import { allChars, charBySlug, type Char } from '@/lib/content/codex'
import { companions } from '@/lib/content/home'
import type { Bi, GenNodeData, GenTraitsData } from '@/lib/content/schema'
import { pick } from '@/lib/i18n'
import { buildMetadata } from '@/lib/metadata'

export const dynamicParams = false

export function generateStaticParams() {
  return allChars.map((c) => ({ slug: c.slug }))
}

export async function generateMetadata({ params }: PageProps<'/[locale]/chars/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const c = charBySlug(slug)
  if (!c) return {}
  const locale = await getLocale()
  return buildMetadata('codex', {
    href: `/chars/${slug}`,
    title: pick(c.name, locale),
    description: pick(c.desc, locale),
    image: await loadFull('chars', c.looks[0].key),
  })
}

type Look = { key: string; label?: Bi; card: StaticImageData; full: StaticImageData }

export default async function CharPage({ params }: PageProps<'/[locale]/chars/[slug]'>) {
  const { slug } = await params
  const c = charBySlug(slug)
  if (!c) notFound()
  const looks: Look[] = await Promise.all(
    c.looks.map(async (l) => ({ ...l, card: await loadCard('chars', l.key), full: await loadFull('chars', l.key) })),
  )
  return <CharDetail c={c} looks={looks} />
}

const NUMERALS = { zh: ['壹', '贰', '叁', '肆'], en: ['I', 'II', 'III', 'IV'] }

type CharView = {
  key: string
  rankLabel: Bi
  desc: Char['desc']
  story: Char['story']
  identity: Char['identity']
  stats: Char['stats']
  weapons: Char['weapons']
  mounts: Char['mounts']
  traits: Char['traits']
  abilities: Char['abilities']
  attrs: Char['attrs']
  tree: Char['tree']
  treeGen: Char['gen']
  gameTraits: GenTraitsData | undefined
}

function resolveViews(c: Char): { hasVariants: boolean; views: CharView[] } {
  const hasVariants = c.looks.some((l) => Boolean(l.variant))
  if (!hasVariants) {
    return {
      hasVariants: false,
      views: [
        {
          key: c.looks[0].key,
          rankLabel: c.rankLabel,
          desc: c.desc,
          story: c.story,
          identity: c.identity,
          stats: c.stats,
          weapons: c.weapons,
          mounts: c.mounts,
          traits: c.traits,
          abilities: c.abilities,
          attrs: c.attrs,
          tree: c.tree,
          treeGen: c.gen,
          gameTraits: c.gameTraits,
        },
      ],
    }
  }
  return {
    hasVariants: true,
    views: c.looks.map((l, i) => {
      const v = l.variant
      const gameTraits =
        c.gameTraits?.kind === 'variant' && c.gameTraits.nodes[i]
          ? { ...c.gameTraits, kind: 'fixed' as const, nodes: [c.gameTraits.nodes[i]] }
          : c.gameTraits
      return {
        key: l.key,
        rankLabel: v?.rankLabel ?? c.rankLabel,
        desc: c.variantTexts?.[l.key]?.desc ?? c.desc,
        story: c.variantTexts?.[l.key]?.story ?? c.story,
        identity: v?.identity ?? c.identity,
        stats: v?.stats ?? c.stats,
        weapons: v?.weapons ?? c.weapons,
        mounts: v?.mounts ?? c.mounts,
        traits: v?.traits ?? c.traits,
        abilities: v?.abilities ?? c.abilities,
        attrs: v?.attrs ?? c.attrs,
        tree: v?.tree ?? c.tree,
        treeGen: (v?.tree ? c.variantTrees?.[l.key] : undefined) ?? c.gen,
        gameTraits,
      }
    }),
  }
}

function CharDetail({ c, looks }: { c: Char; looks: Look[] }) {
  const locale = useLocale()
  const t = useTranslations()
  const chapters = companions.items.find((entry) => entry.slug === c.slug)?.chapters
  const { hasVariants, views } = resolveViews(c)
  const back = (
    <Link className="detail__back" href="/codex/chars">
      ← {t('tabChars')}
    </Link>
  )
  const rows = (list: { k: Bi; v: Bi; form?: Bi }[]) =>
    list.map((r, i) => (
      <li key={i}>
        <p className="rows__head">
          <span className="rows__name">{pick(r.k, locale)}</span>
          {r.form && <span className="rows__form">{pick(r.form, locale)}</span>}
        </p>
        <p className="rows__desc">{pick(r.v, locale)}</p>
      </li>
    ))
  const wrap = (i: number, key: string, node: React.ReactNode) =>
    hasVariants ? (
      <div className={`look-panel look-panel--${i}`} key={key}>
        {node}
      </div>
    ) : (
      <Fragment key={key}>{node}</Fragment>
    )

  return (
    <div className="page detail">
      <div className="measure">
        {back}
        {looks.length > 1 &&
          looks.map((l, i) => (
            <input
              className="looks__radio"
              type="radio"
              name="look"
              id={`look-${i}`}
              key={l.key}
              defaultChecked={i === 0}
              aria-label={l.label ? pick(l.label, locale) : String(i + 1)}
            />
          ))}
        <div className="detail__top">
          <aside className="detail__aside detail__aside--char">
            <Looks name={pick(c.name, locale)} looks={looks} />
          </aside>

          <div className="detail__main detail__main--char">
            {views.map((v, i) =>
              wrap(
                i,
                v.key,
                <>
                  <header className="detail__header">
                    <p className="detail__pills">
                      <span className="pill pill--jade">{pick(v.rankLabel, locale)}</span>
                    </p>
                    {c.epithet && <p className="detail__epithet">{epithetText(c.epithet, locale)}</p>}
                    <h1 className="detail__name">{pick(c.name, locale)}</h1>
                    <p className="detail__alt">{altName(c.name, locale)}</p>
                    <p className="detail__desc">{pick(v.desc, locale)}</p>
                  </header>

                  {v.identity.length > 0 && (
                    <section className="detail__section">
                      <h2 className="eyebrow eyebrow--rule">{t('detail.secIdentity')}</h2>
                      <dl className="kv kv--grid">
                        {v.identity.map((r, idx) => (
                          <div key={idx}>
                            <dt>{pick(r.k, locale)}</dt>
                            <dd>{pick(r.v, locale)}</dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  )}

                  {v.story && (
                    <section className="detail__section">
                      <h2 className="eyebrow eyebrow--rule">{t('detail.secStory')}</h2>
                      {v.story.map((para, idx) => (
                        <p className="detail__story" key={idx}>
                          {pick(para, locale)}
                        </p>
                      ))}
                    </section>
                  )}

                  {v.stats && (
                    <section className="detail__section">
                      <h2 className="eyebrow eyebrow--rule">{t('detail.secStats')}</h2>
                      <div className="forms-scroll">
                        <table className="forms">
                          <thead>
                            <tr>
                              <td />
                              {v.stats.forms.map((f, idx) => (
                                <th scope="col" key={idx}>
                                  {pick(f, locale)}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {v.stats.rows.map((r, idx) => (
                              <tr key={idx}>
                                <th scope="row">{pick(r.k, locale)}</th>
                                {r.v.map((cell, j) => (
                                  <td key={j}>{pick(cell, locale)}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {v.stats.note && <p className="forms__note">{pick(v.stats.note, locale)}</p>}
                    </section>
                  )}

                  {[
                    { head: t('detail.secWeapons'), list: v.weapons },
                    { head: t('detail.secMounts'), list: v.mounts },
                  ]
                    .filter((b) => b.list.length)
                    .map((b) => (
                      <section className="detail__section" key={b.head}>
                        <h2 className="eyebrow eyebrow--rule">{b.head}</h2>
                        <ul className="rows">{rows(b.list)}</ul>
                      </section>
                    ))}
                </>,
              ),
            )}
          </div>
        </div>

        {views.map((v, i) =>
          wrap(
            i,
            `${v.key}-groups`,
            <div className="detail__groups">
              {v.traits.length > 0 && (
                <section>
                  <h2 className="eyebrow eyebrow--rule">{t('detail.secCharTraits')}</h2>
                  <ul className="bullets">
                    {v.traits.map((tr, idx) => (
                      <li className="bullets__item" key={idx}>
                        <span className="bullets__arrow" aria-hidden="true">
                          ▲
                        </span>
                        <p className="bullets__name">{pick(tr.k, locale)}</p>
                        <p className="bullets__desc">
                          {pick(tr.v, locale)}
                          {tr.form && ` · ${pick(tr.form, locale)}`}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {[
                { head: t('detail.secAbilities'), list: v.abilities },
                { head: t('detail.secAttrs'), list: v.attrs },
              ]
                .filter((b) => b.list.length)
                .map((b) => (
                  <section key={b.head}>
                    <h2 className="eyebrow eyebrow--rule">{b.head}</h2>
                    <ul className="rows rows--tiles">{rows(b.list)}</ul>
                  </section>
                ))}
            </div>,
          ),
        )}

        {views.some((v) => v.gameTraits) && (
          <section className="tree traits" id="traits">
            <h2 className="eyebrow eyebrow--rule">{t('detail.secGameTraits')}</h2>
            {views.map((v, i) => (v.gameTraits ? wrap(i, `${v.key}-traits`, <GameTraitsBody traits={v.gameTraits} />) : null))}
          </section>
        )}

        {views.some((v) => v.tree && v.treeGen) && (
          <section className="tree" id="tree">
            <h2 className="eyebrow eyebrow--rule">{t('detail.secTree')}</h2>
            {views.map((v, i) =>
              v.tree && v.treeGen
                ? wrap(
                    i,
                    `${v.key}-tree`,
                    <>
                      {v.tree.note && <p className="tree__note">{pick(v.tree.note, locale)}</p>}
                      {v.tree.branches.map((b, idx) => {
                        const nodes = v.treeGen!.branches.find((g) => g.indent === b.indent)?.nodes ?? []
                        return (
                          <div className="tree__branch" key={idx}>
                            <div className="tree__branch-head">
                              <h3 className="tree__label">{pick(b.label, locale)}</h3>
                              {b.sub && <p className="tree__sub">{pick(b.sub, locale)}</p>}
                            </div>
                            <ol className="tree__nodes">
                              {nodes.map((n) => (
                                <TreeNode n={n} key={n.key} />
                              ))}
                            </ol>
                          </div>
                        )
                      })}
                    </>,
                  )
                : null,
            )}
          </section>
        )}

        {c.companion && (
          <section className="bond-detail" id="bond">
            <h2 className="eyebrow eyebrow--rule">{t('detail.secBond')}</h2>
            <ol className="bond-detail__tiers">
              {c.companion.tiers.map((tier, i) => {
                const chapter = chapters?.[i]
                return (
                  <li key={i}>
                    <span className="bond-detail__num">{NUMERALS[locale][i]}</span>
                    <div>
                      <p className="bond-detail__name">{pick(tier.name, locale)}</p>
                      <p className="bond-detail__desc">{pick(tier.desc, locale)}</p>
                      {chapter && (
                        <figure className="bond-detail__chapter">
                          <SceneImage slug={chapter.art} alt="" sizes="(max-width: 700px) 100vw, 512px" />
                          <figcaption>
                            <strong>{pick(chapter.title, locale)}</strong>
                            {chapter.objective && <p className="bond-detail__desc">{pick(chapter.objective, locale)}</p>}
                          </figcaption>
                        </figure>
                      )}
                      {tier.rewards.length > 0 && (
                        <ul className="dots bond-detail__rewards">
                          {tier.rewards.map((r, j) => (
                            <li key={j}>{pick(r, locale)}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                )
              })}
            </ol>
            {c.companion.effects.length > 0 && (
              <>
                <p className="eyebrow bond-detail__effects-head">
                  {t('detail.bondEffects')} · {pick(c.companion.trait, locale)}
                </p>
                <dl className="kv kv--grid">
                  {c.companion.effects.map((r, i) => (
                    <div key={i}>
                      <dt>{pick(r.k, locale)}</dt>
                      <dd>{pick(r.v, locale)}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </section>
        )}

        {back}
      </div>
    </div>
  )
}

/**
 * 游戏里的「特性」（生成物，见 scripts/export-codex.ts）：传奇人物开局自带一项；通用领主 / 英雄
 * 招募时随机一项，池子长（武士大将 9、巫女 17），收在一个 <details> 里；水师提督三种变体各一项。
 */
function GameTraitsBody({ traits }: { traits: GenTraitsData }) {
  const t = useTranslations()
  const n = traits.nodes.length
  const list = (
    <ol className="tree__nodes">
      {traits.nodes.map((node) => (
        <TreeNode n={node} key={node.key} />
      ))}
    </ol>
  )
  const note = { fixed: 'detail.traitsFixed', random: 'detail.traitsRandom', variant: 'detail.traitsVariant' } as const
  return (
    <>
      <p className="tree__note">{t(note[traits.kind], { n })}</p>
      {traits.kind === 'random' ? (
        <details className="traits__pool">
          <summary className="traits__more">{t('detail.traitsShow', { n })}</summary>
          {list}
        </details>
      ) : (
        list
      )}
    </>
  )
}

/**
 * 大图（高清兵牌）。只有一套外观就是一张图；多套（武士大将三张脸、伊吹两种形态）时下面排一行兵牌，
 * 点哪张换哪张——纯 CSS radio，和更新记录的页签是同一个做法，零 JS。
 * 每套最多四个：CSS 里 :checked 的组合是按序号写死的（80-codex.css）。
 */
function Looks({ name, looks }: { name: string; looks: Look[] }) {
  const locale = useLocale()
  const t = useTranslations()
  if (looks.length === 1) {
    return (
      <div className="detail__art">
        <Image src={looks[0].full} alt={name} sizes="(max-width: 700px) 60vw, 300px" priority />
      </div>
    )
  }
  return (
    <div className="looks">
      <div className="detail__art looks__stage">
        {looks.map((l, i) => (
          <Image
            className={`looks__full looks__full--${i}`}
            src={l.full}
            alt={`${name}${l.label ? ` · ${pick(l.label, locale)}` : ''}`}
            sizes="(max-width: 700px) 60vw, 300px"
            priority={i === 0}
            key={l.key}
          />
        ))}
      </div>
      <p className="eyebrow looks__head">{t('detail.looks')}</p>
      <div className="looks__thumbs">
        {looks.map((l, i) => (
          <label className={`looks__thumb looks__thumb--${i}`} htmlFor={`look-${i}`} key={l.key}>
            <Image src={l.card} alt="" sizes="80px" />
            {l.label && <span>{pick(l.label, locale)}</span>}
          </label>
        ))}
      </div>
    </div>
  )
}

function TreeNode({ n }: { n: GenNodeData }) {
  const locale = useLocale()
  const t = useTranslations()
  const many = n.levels.length > 1
  // 级数很多的只留了首尾两级（登峰造极 100 级）——第二个标签写成「… 100 级」
  const gap = many && n.levels.length === 2 && n.levels[1].level - n.levels[0].level > 1
  return (
    <li className={`tree__node${n.reuse ? ' tree__node--reuse' : ''}`}>
      <span className="tree__icon">
        {n.icon ? <SkillIcon file={n.icon} /> : <span aria-hidden="true">{pick(n.name, locale).slice(0, 1)}</span>}
      </span>
      <div className="tree__body">
        <p className="tree__head">
          <span className="tree__name">{pick(n.name, locale)}</span>
          {n.hub && <span className="pill pill--jade tree__hub">{pick(n.hub, locale)}</span>}
          {n.reuse && <span className="tree__reuse">{t('detail.reuse')}</span>}
        </p>
        {n.unlock && <p className="tree__unlock">{pick(n.unlock, locale)}</p>}
        {n.levels.map((lv, i) => (
          <div className="tree__level" key={lv.level}>
            {many && (
              <p className="tree__level-label">
                {gap && i === 1 ? t('detail.levelLast', { n: lv.level }) : t('detail.level', { n: lv.level })}
              </p>
            )}
            <ul className="tree__effects">
              {lv.lines.map((line, j) => (
                <li key={j}>{pick(line, locale)}</li>
              ))}
            </ul>
          </div>
        ))}
        {n.desc && <p className="tree__desc">{pick(n.desc, locale)}</p>}
      </div>
    </li>
  )
}
