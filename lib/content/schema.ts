// content/ 的形状定义（ROADMAP 决定 11）。类型一律用 z.infer 推出来，不手写 type——
// 手写的 type 只活在编译期，运行时读进来的 JSON 少个字段它一无所知，页面上才变成 undefined。
import { z } from 'zod'

/** 中英同字段。⚠️ 不加 .min(1)：hero.note.zh 是有意留的空串。 */
export const Bilingual = z.object({ zh: z.string(), en: z.string() })

/**
 * content/ 里的对象一律 strict——多写一个键要当场报错，不然拼错的键会被静默丢掉，
 * 而「必填项缺失」的报错会指向错误的地方。`_comment` 是全局允许的例外（三个文件在用）。
 */
function obj<T extends z.ZodRawShape>(shape: T) {
  return z.strictObject({ _comment: z.string().optional(), ...shape })
}

const Slugged = obj({ slug: z.string(), name: Bilingual })

// ---- content/home/*.json ----------------------------------------------------

export const Hero = obj({
  eyebrow: Bilingual,
  wordmark: z.string(), // ⚠️ 不是双语：就一句 "NIPPON EXPEDITION"
  name: Bilingual,
  premise: Bilingual,
  note: Bilingual,
  crest_alt: Bilingual,
  art_alt: Bilingual,
})

/** 附包 / 兼容包卡片。cover 是 assets/packs/<cover>.webp；only 表示只在某一语言的页面出现。 */
export const PackCard = obj({
  cover: z.string(),
  url: z.string(),
  name: Bilingual,
  tag: Bilingual,
  note: Bilingual,
  tone: z.enum(['required', 'optional']).optional(),
  only: z.enum(['zh', 'en']).optional(),
})
export const Overview = obj({
  title: Bilingual,
  items: z.array(Bilingual),
  packs_label: Bilingual,
  /** 前置与附包分两组的组名：必需 / 可选（按 tone 分） */
  groups: obj({ required: Bilingual, optional: Bilingual }),
  packs: z.array(PackCard),
})

/** 水师提督。name / epithet 缺省时取图鉴里这个人物的名字和称号。 */
export const Admirals = obj({
  title: Bilingual,
  lede: Bilingual,
  lead_label: Bilingual,
  items: z.array(obj({
    slug: z.string(),
    look: z.string(),
    name: Bilingual.optional(),
    epithet: Bilingual.optional(),
    lead: Bilingual,
  })),
})

export const Companions = obj({
  title: Bilingual,
  lede: Bilingual,
  tiers_label: Bilingual,
  tiers: z.array(Bilingual),
  chapters_label: Bilingual,
  items: z.array(obj({
    slug: z.string(),
    name: Bilingual,
    /** 图鉴的定位标签不合适时在这里改（叶清霜：剑士） */
    rank: Bilingual.optional(),
    chapters: z.array(obj({ title: Bilingual, art: z.string(), objective: Bilingual.optional() })).length(4),
  })),
  // ⚠️ 全站唯一一处「双语里包数组」——章节序号中文用壹贰叁肆、英文用 I II III IV。
  numerals: z.object({ zh: z.array(z.string()), en: z.array(z.string()) }),
  notes: z.array(Bilingual),
})

/** 通用领主与英雄：名字、定位、简介全取图鉴，这里只定顺序和兵牌外观。 */
export const Generic = obj({
  title: Bilingual,
  items: z.array(obj({ slug: z.string(), look: z.string() })),
})

const UNIT_SIDES = ['cathay', 'nippon'] as const
export const Units = obj({
  title: Bilingual,
  groups: z.array(obj({ name: Bilingual, side: z.enum(UNIT_SIDES), items: z.array(Slugged) })),
  sides: z.strictObject({ cathay: Bilingual, nippon: Bilingual }),
  // 「句子—图鉴链接—句子」：链接是站内的，所以不能写进行内 Markdown（那边的链接一律当站外）
  codex_note: obj({ before: Bilingual, after: Bilingual }),
})

/** tag / outcome 是设计稿要的，短期胜利的 tag 是站点自拟的编号，都允许缺。 */
const VictoryCard = obj({
  tag: z.string().optional(),
  kind: Bilingual,
  name: Bilingual,
  quote: Bilingual,
  goals: z.array(Bilingual),
  outcome: Bilingual.optional(),
})
export const Victory = obj({
  title: Bilingual,
  note: Bilingual.optional(),
  short: VictoryCard,
  routes: z.array(VictoryCard),
})

/** 星月罗盘。stars 按北东南西、moons 按西北东北东南西南排，同序号的星与月相共振（示意图靠这个顺序画）。 */
export const Compass = obj({
  title: Bilingual,
  body: z.array(Bilingual),
  stars: z.array(Bilingual).length(4),
  radiances: z.array(Bilingual).length(4),
  moons: z.array(Bilingual).length(4),
  dial: obj({
    label: Bilingual,
    turn: Bilingual,
    phase: Bilingual,
    star: Bilingual,
    radiance: Bilingual,
    apart: Bilingual,
    hint: Bilingual,
    play: Bilingual,
    pause: Bilingual,
  }),
})

// more / more_link / more_tail 是手工拆开的「句子—链接—句子」，别归一化成一个字符串。
export const Campaign = obj({
  title: Bilingual,
  ai: obj({
    lede: Bilingual,
    items: z.array(Bilingual),
    more: Bilingual,
    more_link: obj({ url: z.string(), label: Bilingual }),
    more_tail: Bilingual,
  }),
  relocations: obj({
    lede: Bilingual,
    head: obj({ lord: Bilingual, dest: Bilingual }),
    rows: z.array(obj({ lord: Bilingual, dest: Bilingual })),
  }),
})

export const Compat = obj({
  title: Bilingual,
  lede: Bilingual,
  packs: z.array(PackCard),
  /** 其他语言：我们的日语版和玩家译本，排在兼容包下面。 */
  langs: obj({ title: Bilingual, packs: z.array(PackCard) }).optional(),
  more: Bilingual,
})

export const Credits = obj({
  title: Bilingual,
  lede: Bilingual,
  items: z.array(obj({ url: z.string(), label: Bilingual })),
  tail: Bilingual,
  donate: obj({ label: Bilingual, note: Bilingual, items: z.array(obj({ url: z.string(), label: Bilingual })) }),
})

// ---- content/faq.json -------------------------------------------------------

export const FaqItem = obj({
  slug: z.string(),
  status: z.enum(['updated', 'fixed']).optional(),
  version: z.string().optional(),
  question: Bilingual,
  answer: z.array(Bilingual), // 永远是数组，哪怕只有一段
  links: z.array(obj({ label: Bilingual, url: z.string() })).optional(),
}).refine((v) => !v.status || Boolean(v.version), {
  message: 'status 要配一个 version，徽章文案里有 {version} 占位',
})
export const Faq = obj({
  sections: z.array(obj({ slug: z.string(), title: Bilingual, items: z.array(FaqItem) })),
  tail: Bilingual,
})

// ---- content/releases/*.{zh,en}.md 的 front matter ---------------------------

export const RELEASE_TYPES = ['release', 'content', 'balance', 'hotfix'] as const
export const CHANNELS = ['main', 'submod'] as const
/** 更新记录能打的标签。每个标签在 messages/*.json 的 tagLabels 里都要有一条——键名对不上是编译错误。 */
export const TAGS = [
  'main',
  'star-moon-compass',
  'stronger-ai',
  'nrs-compat',
  'cathay-compat',
  'yinyin-compat',
  'wuh-compat',
  'techtree-compat',
  'wwd-compat',
] as const
export type Tag = (typeof TAGS)[number]

export const FrontMatter = z
  .strictObject({
    // 1.0.0 有两个点，YAML 当字符串；但将来写 1.1 会变成 number，coerce 兜住
    version: z.coerce.string().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date 必须是 YYYY-MM-DD').optional(),
    title: z.string().optional(),
    channel: z.enum(CHANNELS).default('main'),
    url: z.string().optional(),
    type: z.enum(RELEASE_TYPES).optional(),
    tags: z.array(z.enum(TAGS)).default([]),
  })
  .refine((v) => Boolean(v.version) || Boolean(v.title), {
    message: 'front matter 需要 version，或者一个 title（不跟本体版本号走的条目）',
  })

export type Bi = z.infer<typeof Bilingual>
export type HeroData = z.infer<typeof Hero>
export type OverviewData = z.infer<typeof Overview>
export type PackCardData = z.infer<typeof PackCard>
export type AdmiralsData = z.infer<typeof Admirals>
export type CompanionsData = z.infer<typeof Companions>
export type GenericData = z.infer<typeof Generic>
export type UnitsData = z.infer<typeof Units>
export type VictoryData = z.infer<typeof Victory>
export type CompassData = z.infer<typeof Compass>
export type CampaignData = z.infer<typeof Campaign>
export type CompatData = z.infer<typeof Compat>
export type CreditsData = z.infer<typeof Credits>
export type FaqData = z.infer<typeof Faq>
export type FaqItemData = z.infer<typeof FaqItem>
export type FrontMatterData = z.infer<typeof FrontMatter>

// ---- content/codex/ ----------------------------------------------------------
//
// 图鉴（兵种页 / 人物页）。两类文件：
//   content/codex/{units,chars}/<slug>.json   手写，内容照 mod 仓库的设计书整理
//   content/codex/generated/…                 scripts/export-codex.ts 从 data/vanilla 生成，别手改
// 手写的那份只放设计书里才有的东西（定位、招募、数值、说明文字）；技能、部队属性、
// 技能树这些游戏里真实存在的条目一律走生成，名字、描述、图标都是游戏原文。
// 兵种名、兵牌短文、图鉴长文也是游戏原文（loc），同样走生成（data/vanilla/unit-texts.json），
// 手写文件里不写——手抄那阵子 loc 改过几处，站点一条都没跟上。

/** 数值格：纯数字、「150／300」这类不分语言的写成字符串，带文字的写双语。 */
export const Cell = z.union([z.string(), Bilingual])

const KV = obj({ k: Bilingual, v: Bilingual })
/** 设计书表格的一行。form 是「生效形态」那一列（全形态就不写）。 */
const Row = obj({ k: Bilingual, v: Bilingual, form: Bilingual.optional() })

export const UNIT_GROUPS = ['fleet', 'nippon', 'akatsuki', 'lishan'] as const
/** 图鉴索引的分组，照游戏里 main_units.caste 归：近战步兵 / 远程步兵与火炮 / 怪物、战兽、怪物步兵与怪物骑兵 */
export const UNIT_KINDS = ['melee', 'ranged', 'monster'] as const

/**
 * 兵种页数值表能引用的 DB 数值。值由 mod 仓库 tools/build_site_vanilla_export.py 从 DB 算出
 * （data/vanilla/units 的 stats_from_db），export:codex 带进 generated，页面按 key 取。
 * 手写数字会随平衡改动过期——1.1.1 的改动就一条都没同步过来——所以这些行一律写 stat。
 * 说明 n 里也可以用 {key} 引用同一张表，另有 {hp_total}（单模型生命值 × 人数）。
 */
export const UNIT_STATS = [
  'melee_attack', 'melee_defence', 'melee_damage', 'bonus_v_large', 'bonus_v_infantry', 'melee_interval',
  'charge_bonus', 'missile_damage', 'missile_bonus_v_large', 'range', 'ammo', 'reload', 'armour',
  'leadership', 'speed', 'speed_fly', 'hp', 'hp_artillery', 'num_men',
  'resist_magic', 'resist_missile', 'resist_physical', 'resist_flame', 'resist_all',
] as const

const StatRow = obj({
  k: Bilingual,
  stat: z.enum(UNIT_STATS).optional(),
  v: Cell.optional(),
  n: Bilingual.optional(),
  /** 这一行的标签本来对应某个 stat，却只能手写时（沧溟巨炮两种弹要分开写）写明原因 */
  manual: z.string().optional(),
}).refine((r) => Boolean(r.stat) !== Boolean(r.v), { message: 'stat 与 v 恰好写一个' })

export const CodexUnit = obj({
  slug: z.string(),
  /** land_units key，生成那一侧按它去 data/vanilla/units 找技能与部队属性，
      去 data/vanilla/unit-texts.json 取兵种名、兵牌短文与图鉴长文 */
  unit: z.string(),
  group: z.enum(UNIT_GROUPS),
  kind: z.enum(UNIT_KINDS),
  summonOnly: z.boolean().optional(),
  /** 战场定位，标题上方那一行 */
  role: Bilingual,
  /** 设计书「兵种类型」表里给玩家看的那几行（兵种类别、武器配置、护甲与盾牌、训练等级） */
  type: z.array(KV),
  recruit: z.array(KV),
  /** 招募费 / 维持费不再手写，取 generated 里的 DB 值 */
  stats: z.array(StatRow),
  /** 设计书「特性」一节：兵牌上那些 ▲ 条目。down 是 ▼（缺点） */
  traits: z.array(obj({ name: Bilingual, desc: Bilingual, down: z.boolean().optional() })),
  /** 技能的效果说明，按 unit_abilities key 挂到生成的那一条下面（设计书「技能」表的效果列） */
  effects: z.record(z.string(), Bilingual).default({}),
  /** 设计书「部队属性」里有、DB 的 unit_attributes 里没有的（攻城者这类派生说法） */
  attrsExtra: z.array(obj({ name: Bilingual, desc: Bilingual })).default([]),
})

export const CHAR_RANKS = ['legendary-lord', 'legendary-hero', 'lord', 'hero'] as const

const CharStats = obj({
  forms: z.array(Bilingual).min(1),
  rows: z.array(obj({ k: Bilingual, v: z.array(Cell) })),
  note: Bilingual.optional(),
}).refine((s) => s.rows.every((r) => r.v.length === s.forms.length), {
  message: '数值表每一行的格数要和 forms 一样多',
})

const CharTree = obj({
  /** data/vanilla/skills/<subject>.json */
  subject: z.string(),
  note: Bilingual.optional(),
  branches: z.array(
    obj({
      /** 游戏技能树里的第几行（character_skill_nodes.indent） */
      indent: z.number(),
      /** 'npex'：这一行只列原创节点（原版战斗线里夹着一个专属节点的那种） */
      only: z.literal('npex').optional(),
      label: Bilingual,
      sub: Bilingual.optional(),
    }),
  ),
})

const CharLookVariant = obj({
  /** 这套外观自己的 land_units key：简介与长文按它取，不写就沿用人物的 */
  unit: z.string().optional(),
  rankLabel: Bilingual.optional(),
  identity: z.array(KV).optional(),
  stats: CharStats.optional(),
  weapons: z.array(Row).optional(),
  mounts: z.array(Row).optional(),
  traits: z.array(Row).optional(),
  abilities: z.array(Row).optional(),
  attrs: z.array(Row).optional(),
  tree: CharTree.optional(),
})

export const CodexChar = obj({
  slug: z.string(),
  rank: z.enum(CHAR_RANKS),
  name: Bilingual,
  /** 『』里那个称号，不带书名号 */
  epithet: Bilingual.optional(),
  /** 标题上方的药丸：位阶 · 定位 */
  rankLabel: Bilingual,
  /** 外观。key 对应 assets/chars/<key>.webp 与 assets/chars/full/<key>.webp；第一个是默认 */
  looks: z.array(obj({ key: z.string(), label: Bilingual.optional(), variant: CharLookVariant.optional() })).min(1),
  /** land_units key（_0 那一个）。兵牌短文 / 图鉴长文由 export:codex 按它从 loc 生成 */
  unit: z.string(),
  identity: z.array(KV),
  stats: CharStats.optional(),
  weapons: z.array(Row).default([]),
  mounts: z.array(Row).default([]),
  traits: z.array(Row).default([]),
  abilities: z.array(Row).default([]),
  attrs: z.array(Row).default([]),
  /** 技能树。只列本 mod 原创的那几行；整行原版复用的不列 */
  tree: CharTree.optional(),
  /** 游戏里的「特性」（开局特性 / 随机天性）从哪几套技能树取，默认就是 tree.subject。
      多套 = 招募面板上的几位候选各带一项（水师提督三席） */
  traitsFrom: z.array(z.string()).min(1).optional(),
  /** 远征同伴：四档羁绊。name / desc 是同伴特性那一档的名字与风味文，rewards 是达成这一档发的奖励，
      都照 loc（cth_npex_companions）原文；effects 是同伴特性本身的数值（设计书「同伴特性」） */
  companion: obj({
    trait: Bilingual,
    tiers: z.array(obj({ name: Bilingual, desc: Bilingual, rewards: z.array(Bilingual) })).length(4),
    effects: z.array(KV),
  }).optional(),
})

// ---- content/codex/generated/ ------------------------------------------------

const GenIcon = z.string().nullable()

export const GenAbility = z.strictObject({
  key: z.string(),
  source: z.enum(['vanilla', 'npex']),
  name: Bilingual,
  desc: Bilingual.nullable(),
  icon: GenIcon,
})

/** loc 长文，按空行分段 */
const GenParagraphs = z.array(Bilingual).min(1)

export const GenUnit = z.strictObject({
  _comment: z.string(),
  unit: z.string(),
  /** 兵种名（loc land_units_onscreen_name） */
  name: Bilingual,
  /** 兵牌短文（loc unit_description_short_texts） */
  desc: Bilingual,
  /** 图鉴长文（loc unit_description_historical_texts）；与短文同句的为 null */
  story: GenParagraphs.nullable(),
  abilities: z.array(GenAbility),
  attrs: z.array(GenAbility),
  /** DB 算出的数值（招募费、战场属性），键见 build_site_vanilla_export.py 的 unit_stats() */
  stats: z.record(z.string(), z.union([z.number(), z.array(z.number())])),
})

/** 人物的兵牌短文与图鉴长文，同样取 loc */
export const GenChar = z.strictObject({
  _comment: z.string(),
  unit: z.string(),
  desc: Bilingual,
  story: GenParagraphs.nullable(),
})

export const GenNode = z.strictObject({
  key: z.string(),
  name: Bilingual,
  desc: Bilingual.nullable(),
  /** 每级一组效果行；单级技能就只有一组。级数很多的（登峰造极 100 级）只留首尾两级 */
  levels: z.array(z.strictObject({ level: z.number(), lines: z.array(Bilingual) })),
  icon: GenIcon,
  /** 原版技能（这一行里复用的节点，页面上压灰） */
  reuse: z.boolean(),
  unlock: Bilingual.nullable(),
  /** 「需 4/5」这种多父节点汇合 */
  hub: Bilingual.nullable(),
})

export const GenTree = z.strictObject({
  _comment: z.string(),
  subject: z.string(),
  branches: z.array(z.strictObject({ indent: z.number(), nodes: z.array(GenNode) })),
})

/** 游戏里的「特性」：技能树里藏起来（visible_in_ui = false）的第 6 行。
    fixed：开局自带的一项（传奇人物）；random：招募时从池子里随机一项（通用领主 / 英雄）；
    variant：每位候选各带一项（traitsFrom 列了多套树） */
export const GenTraits = z.strictObject({
  _comment: z.string(),
  kind: z.enum(['fixed', 'random', 'variant']),
  subjects: z.array(z.string()),
  nodes: z.array(GenNode),
})

export type CodexUnitData = z.infer<typeof CodexUnit>
export type CodexCharData = z.infer<typeof CodexChar>
export type CharLookVariantData = z.infer<typeof CharLookVariant>
export type GenUnitData = z.infer<typeof GenUnit>
export type GenCharData = z.infer<typeof GenChar>
export type GenTreeData = z.infer<typeof GenTree>
export type GenNodeData = z.infer<typeof GenNode>
export type GenTraitsData = z.infer<typeof GenTraits>
export type GenAbilityData = z.infer<typeof GenAbility>

// ---- content/lore.json -------------------------------------------------------

/** 背景故事页。正文尽量直接用游戏里的中英原文（开场短片旁白、加载屏、图鉴长文），
    少数串联段落照 mod 的 _docs/lore 整理。章节序号由页面按顺序给，不写在数据里。 */
export const Lore = obj({
  title: Bilingual,
  lede: Bilingual,
  chapters: z.array(
    obj({
      /** 锚点：/lore#<id> */
      id: z.string(),
      title: Bilingual,
      /** 引文，一行一条（开场短片旁白那种分行的诗体） */
      quote: z.array(Bilingual).default([]),
      body: z.array(Bilingual),
      pairs: z.array(KV).default([]),
    }),
  ),
  routesTitle: Bilingual,
})

export type LoreData = z.infer<typeof Lore>

// ---- content/compat.json -----------------------------------------------------

/** 兼容性拓扑页。中心是本体，四类节点：前置 / 兼容包接通 / 可直接共存 / 冲突；
    语言包挂在它本地化的那个节点下面。url 可以分语言（巧匠行会中英是两个工坊条目）。 */
export const COMPAT_GROUPS = ['required', 'full', 'ok', 'conflict'] as const
const Url = z.union([z.string(), Bilingual])

export const CompatPage = obj({
  lede: Bilingual,
  hub: Bilingual,
  hubSub: Bilingual,
  groups: z.array(obj({ key: z.enum(COMPAT_GROUPS), label: Bilingual, desc: Bilingual })),
  nodes: z.array(
    obj({
      key: z.string(),
      group: z.enum(COMPAT_GROUPS),
      name: Bilingual,
      /** 节点收起时显示的短名 */
      short: Bilingual,
      note: Bilingual,
      url: Url.optional(),
      /** 经由哪个兼容包接通 */
      via: obj({ label: Bilingual, url: z.string() }).optional(),
      /** 还没定论（可能冲突、待实机验证） */
      tbd: z.boolean().optional(),
    }),
  ),
  langs: z.array(
    obj({
      key: z.string(),
      /** 挂在哪个节点下；'hub' 是本体 */
      of: z.string(),
      only: z.enum(['zh', 'en']),
      name: Bilingual,
      short: Bilingual,
      note: Bilingual,
      url: z.string(),
    }),
  ),
  note: Bilingual,
})

export type CompatPageData = z.infer<typeof CompatPage>
