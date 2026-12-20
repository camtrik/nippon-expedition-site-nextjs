#!/usr/bin/env python3
"""
build_art.py — 从 mod 仓库的美术母版生成站点用的图。

    pip install pillow
    python3 scripts/build_art.py [--mod <nippon_expedition 目录>]
    python3 scripts/build_art.py --only chars scenes

--mod 默认是 ../nippon_expedition（本仓库在 mod 工作区里时的相对位置）。
mod 那边重画了兵牌 / 立绘之后重跑一次，产物入库。

产物（全部是生成物，别手改）：
    assets/units/<slug>.webp            兵牌 240×520，撕边
    assets/units/full/<slug>.webp       兵种页大图 640 宽，不撕边
    assets/chars/<key>.webp             人物卡 240×520，撕边
    assets/chars/full/<key>.webp        人物页大图 640 宽，12:26，不撕边（同兵种页）
    assets/scenes/<slug>.jpg            同伴横幅与图鉴章节插画 800×450
    assets/site/poster-1800.webp        背景故事页头图
    assets/site/harbour-{1800,1100}.webp 首页封面，与游戏当前 loading 图同步

撕边遮罩全站共用一张：取 design/source 快照里 tide_guard_full_torn_edge.png 的 alpha，
按目标尺寸缩放——和 mod 仓库 tools/build_torn_edge.py 是同一张遮罩。mod 那边重画后
只更新了 `_full.png` 与游戏内的 120×260，不再有大尺寸撕边版，所以撕边在这里现做。

RGB 与 alpha 分开缩放：母版是不透明的，撕边只是盖上去的遮罩，先合成再缩会把边缘外的
颜色带进半透明像素里。
"""
from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MASK_SRC = ROOT / "design/source/nippon_expedition/art_source/concepts/tide_guard/tide_guard_full_torn_edge.png"

CARD = (240, 520)
FULL_W = 640
SCENE = (800, 450)

# 站点 slug -> art_source/concepts 下的 `_full.png`
UNITS = {
    "shiokaze-armed-company": "shiokaze/cards_codex_20261109_r3_background/pistol_c_full.png",
    "shiokaze-hand-cannons": "shiokaze/cards_codex_20261109_r5_flame/flame_d_fix2_full.png",
    "shiokaze-land-ship": "shiokaze/cards_codex_20261109_r2/ship_a_full.png",
    "jade-sea-warriors": "jade_sea_sailors/jade_sea_sailors_full.png",
    "jade-sea-sailors-dual": "jade_sea_sailors_dual/jade_sea_sailors_dual_full.png",
    "axe-guard": "axe_guard/axe_guard_full.png",
    "tide-guard": "tide_guard/tide_guard_full.png",
    "fleet-gunners": "jade_sea_fleet_gunner/jade_sea_fleet_gunner_full.png",
    "jinjing-riders": "jinjing_lion/jinjing_lion_full.png",
    "empyrean-guard": "empyrean_guard/empyrean_guard_full.png",
    "abyssal-grand-cannon": "abyssal_grand_cannon/abyssal_grand_cannon_full.png",
    "tamed-cold-ones": "tamed_cold_one/tamed_cold_one_full.png",
    "pelagic-wyrm": "ocean_wyrm/ocean_wyrm_full.png",
    "leviathan": "leviathan/leviathan_full.png",
    "cloud-sail": "yunfan/portraits_codex_20261128/reroll_b/card_04_full.png",
    "mengchong-sky-frigate": "mengchong/portraits_codex_20261205/card_r4a_grade_c_recrop_closer_10_full.png",
    "longxiang-sky-flagship": "longxiang/portraits_codex_20261205/card_r2a_full.png",
    "floating-menagerie": "baishouyuan/portraits_codex_20261205/card_b_zoom2_full.png",
    "lishan-single-sword": "lishan_disciples/cards_codex_20261127b/single_sword_full.png",
    "lishan-dual-swords": "lishan_disciples/cards_codex_20261127b/dual_swords_full.png",
    "yari-samurai": "yari_samurai/yari_samurai_full.png",
    "yari-cavalry": "yari_cavalry/yari_cavalry_full.png",
    "teppo-samurai": "teppo_samurai/teppo_samurai_full.png",
    "thunderblade-hatamoto": "hatamoto/thunderblade_hatamoto_full.png",
    "kirin": "kirin/kirin_full.png",
    "inari-fox": "shrine_messenger/shrine_messenger_full.png",
    "akatsuki-shu-katana": "akatsuki_shu_katana/akatsuki_shu_katana_full.png",
    "akatsuki-shu-bow": "akatsuki_shu_bow/akatsuki_shu_bow_full.png",
    "kunikuzushi-oni": "kunikuzushi_oni/kunikuzushi_oni_full.png",
    "yari-ashigaru": "yari_ashigaru/yari_ashigaru_full.png",
    "matchlock-ashigaru": "matchlock_ashigaru/matchlock_ashigaru_full.png",
    "bow-ashigaru": "bow_ashigaru/bow_ashigaru_full.png",
    "misaki-crow": "misaki_crow/misaki_crow_full.png",
    "wave-queller-guard": "jinjun_shen/cards_codex_20261220_r10/zhenlan_r10_bow_a_full.png",
    "cloudpiercer-dragon-riders": "jinjun_shen/cards_codex_20261220_r12/lingxiao_r12_a1_full.png",
    "narukami-retinue": "jinjun_nippon/cards_codex_20261220/narukami_r9a_top2_b_full.png",
    "tachibana-samidareshu": "jinjun_nippon/cards_codex_20261219/teppo_a_full.png",
    "kirin-horoshu": "jinjun_nippon/cards_codex_20261220/kirin_r3_a_full.png",
}

# 人物：key -> `_full.png`（12:26 高清兵牌），和兵种一样同一张出人物卡与人物页大图。
# 2026-10-12 起七张原本只有 159–257 宽的（沈长风、直虎、纱代、瑟兰娜、伊吹两形、巫女）
# 已在 mod 那边高清化到约 709×1536（mod 提交 9b6fddc4），和武士大将、水师提督同一规格。
CHARS = {
    "ryuka": "ryu/portraits_codex_20261104/card_b3_full.png",
    "shen-changfeng": "shen_changfeng/shen_changfeng_full.png",
    "yin-ling": "yinling/yinling_full.png",
    "naotora": "tachibana_naotora/tachibana_naotora_full.png",
    "sayo": "sayo/sayo_full.png",
    "serena": "serena/serena_full.png",
    "ibuki": "ibuki/ibuki_full.png",
    "ibuki-yokai": "ibuki/ibuki_yokai_full.png",
    "ye-qingshuang": "jianxian/jianxian_full.png",
    "samurai-taisho-01": "samurai_daisho/samurai_taisho_01_full.png",
    "samurai-taisho-02": "samurai_daisho/samurai_taisho_02_full.png",
    "samurai-taisho-03": "samurai_daisho/samurai_taisho_03_full.png",
    "miko": "miko/miko_head1_full.png",
    # 10-30 已进游戏的三席对齐母版；admiral 根目录 *_full.png 仍是旧构图。
    "fleet-admiral-01": "admiral/old/vanguard_portraits_codex_20261030/card_a2_aligned_full.png",
    "fleet-admiral-02": "admiral/old/paoling_portraits_codex_20261030/old_card_aligned_full.png",
    "fleet-admiral-03": "admiral/old/yuchao_portraits_codex_20261030/card_b_aligned_full.png",
}

# 首页横幅沿用原图。图鉴使用游戏「纪事画卷」的彩色章节插画。
CHRONICLE_SLUGS = {
    "ryuka": "ryuka",
    "sayo": "sayo",
    "serena": "serena",
    "naotora": "tachibana_naotora",
    "ibuki": "ibuki",
}
SCENES = {
    "ryuka": "ryu/scenes/ryuka_quest_ch1_katana_and_revolver.png",
    "sayo": "sayo/scenes/sayo_quest_ch1_shrine_bell.png",
    "serena": "serena/scenes/serena_completion.png",
    "naotora": "tachibana_naotora/scenes/naotora_quest_ch1_one_exchange.png",
    "ibuki": "ibuki/scenes/ibuki_quest_ch1_dawn_oath.png",
    "ye-qingshuang": "jianxian/scenes/jianxian_quest_ch1_miasma_frost_closeup.png",
    "ye-qingshuang-chapter-2": "jianxian/scenes/jianxian_quest_ch2_night_cliff.png",
    "ye-qingshuang-chapter-3": "chronicle_panel_colour/ye_qingshuang_scene3.png",
    "ye-qingshuang-chapter-4": "jianxian/scenes/jianxian_quest_ch4_back_to_back.png",
    **{
        f"{slug}-chapter-{chapter}": f"chronicle_panel_colour/{source}_scene{chapter}.png"
        for slug, source in CHRONICLE_SLUGS.items()
        for chapter in range(1, 5)
    },
}

# 直接取现役 loading 运行图，避免概念图候选编号与实际游戏版本不一致。
POSTER = "ui/loading_ui/load_images/cth_npex_jade_sea_fleet.png"


def fit(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    """等比缩放后居中裁到目标比例。"""
    tw, th = size
    scale = max(tw / im.width, th / im.height)
    w, h = round(im.width * scale), round(im.height * scale)
    im = im.resize((w, h), Image.LANCZOS)
    left, top = (w - tw) // 2, (h - th) // 2
    return im.crop((left, top, left + tw, top + th))


def to_width(im: Image.Image, w: int) -> Image.Image:
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def torn_card(src: Path, mask: Image.Image) -> Image.Image:
    rgb = fit(Image.open(src).convert("RGB"), CARD)
    rgb.putalpha(mask.resize(CARD, Image.LANCZOS))
    return rgb


def save_webp(im: Image.Image, dst: Path, quality: int) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst, "WEBP", quality=quality, method=6)
    print(f"  {dst.relative_to(ROOT)}  {im.width}×{im.height}  {dst.stat().st_size // 1024} KB")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--mod", type=Path, default=ROOT.parent / "nippon_expedition")
    ap.add_argument("--only", nargs="+", choices=("units", "chars", "scenes", "poster"),
                    default=("units", "chars", "scenes", "poster"), help="只生成指定类型")
    args = ap.parse_args()
    concepts = args.mod / "art_source" / "concepts"
    if not concepts.is_dir():
        raise SystemExit(f"找不到 {concepts}，用 --mod 指到 mod 仓库的 nippon_expedition 目录")

    mask = Image.open(MASK_SRC).convert("RGBA").getchannel("A")

    print("兵牌")
    for slug, rel in (UNITS.items() if "units" in args.only else ()):
        src = concepts / rel
        save_webp(torn_card(src, mask), ROOT / "assets/units" / f"{slug}.webp", 90)
        save_webp(to_width(Image.open(src).convert("RGB"), FULL_W), ROOT / "assets/units/full" / f"{slug}.webp", 85)

    print("人物")
    for key, rel in (CHARS.items() if "chars" in args.only else ()):
        src = concepts / rel
        save_webp(torn_card(src, mask), ROOT / "assets/chars" / f"{key}.webp", 90)
        save_webp(to_width(Image.open(src).convert("RGB"), FULL_W), ROOT / "assets/chars/full" / f"{key}.webp", 85)

    print("同伴横幅")
    for slug, rel in (SCENES.items() if "scenes" in args.only else ()):
        dst = ROOT / "assets/scenes" / f"{slug}.jpg"
        fit(Image.open(concepts / rel).convert("RGB"), SCENE).save(dst, "JPEG", quality=86, optimize=True, progressive=True)
        print(f"  {dst.relative_to(ROOT)}  {dst.stat().st_size // 1024} KB")

    if "poster" in args.only:
        print("头图")
        poster = Image.open(args.mod / POSTER).convert("RGB")
        save_webp(poster.resize((1800, round(poster.height * 1800 / poster.width)), Image.LANCZOS),
                  ROOT / "assets/site/poster-1800.webp", 82)
        for width in (1800, 1100):
            save_webp(to_width(poster, width), ROOT / "assets/site" / f"harbour-{width}.webp", 82)


if __name__ == "__main__":
    main()
