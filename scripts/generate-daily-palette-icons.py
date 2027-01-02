#!/usr/bin/env python3
"""
TGL-054: Build-time generator for 14 official palettes (00..13) x 31 dates (01..31)
= 434 dynamic adaptive launcher icons (.DayIcon_{code}_{dd}) for Tanggalan.

Reads palette hex colors directly from src/data/palettes.ts (single source of truth)
and official digit vector path(s) from android-native/app/src/main/res/drawable/ic_day_01..31.xml.
All icons use standardized safe zone scaleX="0.64" scaleY="0.64".
"""

from __future__ import annotations

import argparse
import os
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ANDROID_NS = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ANDROID_NS)
NS = f"{{{ANDROID_NS}}}"

CAPSULE_PATH = (
    "M296,212 L728,212 A56,56 0 0,1 784,268 L784,268 "
    "A56,56 0 0,1 728,324 L296,324 A56,56 0 0,1 240,268 "
    "L240,268 A56,56 0 0,1 296,212 Z"
)
BAR_PATH = (
    "M386,742 L430,742 A32,32 0 0,1 462,774 L462,774 "
    "A32,32 0 0,1 430,806 L386,806 A32,32 0 0,1 354,774 "
    "L354,774 A32,32 0 0,1 386,742 Z"
)
DOT2_PATH = "M502,774 A32,32 0 1,0 566,774 A32,32 0 1,0 502,774 Z"
DOT3_PATH = "M606,774 A32,32 0 1,0 670,774 A32,32 0 1,0 606,774 Z"


def parse_palettes(palettes_ts: Path) -> list[dict[str, str]]:
    text = palettes_ts.read_text(encoding="utf-8")
    m = re.search(r"export const PALETTES[^=]*=\s*\[(.*?)\];", text, re.S)
    if not m:
        raise RuntimeError(f"Could not find PALETTES array in {palettes_ts}")
    block = m.group(1)

    palettes: list[dict[str, str]] = []
    for obj_m in re.finditer(r"\{([^{}]+)\}", block):
        body = obj_m.group(1)
        fields: dict[str, str] = {}
        for key in ("code", "name", "primary", "primaryContainer", "surface", "dot1", "dot2", "dot3"):
            km = re.search(rf"{key}\s*:\s*'([^']+)'", body)
            if km:
                fields[key] = km.group(1)
        if "code" in fields and "primary" in fields:
            palettes.append(fields)

    palettes.sort(key=lambda p: p["code"])
    codes = [p["code"] for p in palettes]
    expected = [f"{i:02d}" for i in range(14)]
    if codes != expected:
        raise RuntimeError(f"Expected palette codes {expected}, got {codes}")
    return palettes


def extract_digit_paths(drawable_dir: Path) -> dict[int, list[dict[str, str]]]:
    digits: dict[int, list[dict[str, str]]] = {}
    for day in range(1, 32):
        dd = f"{day:02d}"
        xml_path = drawable_dir / f"ic_day_{dd}.xml"
        if not xml_path.is_file():
            raise FileNotFoundError(f"Missing master daily icon: {xml_path}")
        tree = ET.parse(xml_path)
        root = tree.getroot()
        paths: list[dict[str, str]] = []
        for elem in root.iter("path"):
            stroke_color = elem.get(f"{NS}strokeColor")
            path_data = elem.get(f"{NS}pathData")
            if stroke_color and path_data:
                paths.append(
                    {
                        "pathData": path_data,
                        "strokeWidth": elem.get(f"{NS}strokeWidth", "64"),
                        "strokeLineCap": elem.get(f"{NS}strokeLineCap", "round"),
                        "strokeLineJoin": elem.get(f"{NS}strokeLineJoin", "round"),
                    }
                )
        if not paths:
            raise RuntimeError(f"No digit stroke path found in {xml_path}")
        digits[day] = paths
    return digits


def build_foreground_xml(palette: dict[str, str], digit_paths: list[dict[str, str]]) -> str:
    digit_lines = []
    for dp in digit_paths:
        digit_lines.append(
            f"""        <path
            android:pathData="{dp['pathData']}"
            android:strokeColor="{palette['primary']}"
            android:strokeLineCap="{dp['strokeLineCap']}"
            android:strokeLineJoin="{dp['strokeLineJoin']}"
            android:strokeWidth="{dp['strokeWidth']}" />"""
        )
    digits_block = "\n".join(digit_lines)
    return f"""<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="1024"
    android:viewportHeight="1024">
    <group
        android:pivotX="512"
        android:pivotY="512"
        android:scaleX="0.64"
        android:scaleY="0.64">
        <path
            android:fillColor="{palette['primaryContainer']}"
            android:pathData="{CAPSULE_PATH}" />
{digits_block}
        <path
            android:fillColor="{palette['dot1']}"
            android:pathData="{BAR_PATH}" />
        <path
            android:fillColor="{palette['dot2']}"
            android:pathData="{DOT2_PATH}" />
        <path
            android:fillColor="{palette['dot3']}"
            android:pathData="{DOT3_PATH}" />
    </group>
</vector>
"""


def build_mono_xml(digit_paths: list[dict[str, str]]) -> str:
    digit_lines = []
    for dp in digit_paths:
        digit_lines.append(
            f"""        <path
            android:pathData="{dp['pathData']}"
            android:strokeColor="#000000"
            android:strokeLineCap="{dp['strokeLineCap']}"
            android:strokeLineJoin="{dp['strokeLineJoin']}"
            android:strokeWidth="{dp['strokeWidth']}" />"""
        )
    digits_block = "\n".join(digit_lines)
    return f"""<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="1024"
    android:viewportHeight="1024">
    <group
        android:pivotX="512"
        android:pivotY="512"
        android:scaleX="0.64"
        android:scaleY="0.64">
        <path
            android:fillColor="#000000"
            android:fillAlpha="0.28"
            android:pathData="{CAPSULE_PATH}" />
{digits_block}
        <path
            android:fillColor="#000000"
            android:pathData="{BAR_PATH}" />
        <path
            android:fillColor="#000000"
            android:fillAlpha="0.72"
            android:pathData="{DOT2_PATH}" />
        <path
            android:fillColor="#000000"
            android:fillAlpha="0.52"
            android:pathData="{DOT3_PATH}" />
    </group>
</vector>
"""


def build_adaptive_mipmap_xml(code: str, dd: str) -> str:
    return f"""<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_palette_bg_{code}" />
    <foreground android:drawable="@drawable/ic_day_{code}_{dd}" />
    <monochrome android:drawable="@drawable/ic_day_{dd}_mono" />
</adaptive-icon>
"""


def normalize_opaque_hex(color: str) -> str:
    clean = color.strip().lstrip("#")
    if len(clean) == 8:
        clean = clean[2:]
    if len(clean) != 6 or not re.fullmatch(r"[0-9A-Fa-f]{6}", clean):
        return "#F2FBFB"
    return f"#{clean.upper()}"


def build_colors_xml(palettes: list[dict[str, str]]) -> str:
    lines = ['<?xml version="1.0" encoding="utf-8"?>', "<resources>"]
    for p in palettes:
        bg_hex = normalize_opaque_hex(p["surface"])
        lines.append(f'    <color name="ic_palette_bg_{p["code"]}">{bg_hex}</color>')
    lines.append("</resources>")
    lines.append("")
    return "\n".join(lines)


def patch_manifest_aliases(manifest_path: Path, palettes: list[dict[str, str]]) -> None:
    tree = ET.parse(manifest_path)
    root = tree.getroot()
    app = root.find("application")
    if app is None:
        raise RuntimeError(f"Missing <application> in {manifest_path}")

    main_activity = None
    for act in app.findall("activity"):
        name = act.get(f"{NS}name", "")
        if name.endswith(".MainActivity") or name == "MainActivity":
            main_activity = act
            break
    if main_activity is None:
        raise RuntimeError(f"MainActivity not found in {manifest_path}")
    main_name = main_activity.get(f"{NS}name", ".MainActivity")

    # Remove old aliases before regenerating all 434
    insert_idx = None
    for idx, child in enumerate(list(app)):
        if child.tag == "activity-alias":
            aname = child.get(f"{NS}name", "")
            if aname.startswith(".DayIcon") or aname.startswith(".LauncherIcon"):
                if insert_idx is None:
                    insert_idx = idx
                app.remove(child)

    if insert_idx is None:
        children = list(app)
        insert_idx = children.index(main_activity) + 1

    new_aliases: list[ET.Element] = []
    for p in palettes:
        code = p["code"]
        for day in range(1, 32):
            dd = f"{day:02d}"
            enabled = "true" if (code == "00" and day == 1) else "false"
            alias = ET.Element(
                "activity-alias",
                {
                    f"{NS}name": f".DayIcon_{code}_{dd}",
                    f"{NS}enabled": enabled,
                    f"{NS}exported": "true",
                    f"{NS}icon": f"@mipmap/ic_launcher_day_{code}_{dd}",
                    f"{NS}roundIcon": f"@mipmap/ic_launcher_day_{code}_{dd}",
                    f"{NS}label": "@string/app_name",
                    f"{NS}targetActivity": main_name,
                },
            )
            flt = ET.SubElement(alias, "intent-filter")
            ET.SubElement(flt, "action", {f"{NS}name": "android.intent.action.MAIN"})
            ET.SubElement(flt, "category", {f"{NS}name": "android.intent.category.LAUNCHER"})
            new_aliases.append(alias)

    for offset, alias in enumerate(new_aliases):
        app.insert(insert_idx + offset, alias)

    ET.indent(tree, space="    ")
    tree.write(manifest_path, encoding="utf-8", xml_declaration=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate 14x31 palette daily adaptive launcher icons.")
    parser.add_argument(
        "--palettes-ts",
        default="src/data/palettes.ts",
        help="Path to src/data/palettes.ts",
    )
    parser.add_argument(
        "--source-drawable-dir",
        default="android-native/app/src/main/res/drawable",
        help="Directory containing master ic_day_01..31.xml",
    )
    parser.add_argument(
        "--res-dir",
        required=True,
        help="Output Android res directory (e.g., android/app/src/main/res)",
    )
    parser.add_argument(
        "--write-manifest",
        default="",
        help="Optional AndroidManifest.xml path to update with 434 .DayIcon_{code}_{dd} aliases",
    )
    args = parser.parse_args()

    palettes = parse_palettes(Path(args.palettes_ts))
    digits = extract_digit_paths(Path(args.source_drawable_dir))

    res_dir = Path(args.res_dir)
    drawable_out = res_dir / "drawable"
    mipmap_out = res_dir / "mipmap-anydpi-v26"
    values_out = res_dir / "values"

    drawable_out.mkdir(parents=True, exist_ok=True)
    mipmap_out.mkdir(parents=True, exist_ok=True)
    values_out.mkdir(parents=True, exist_ok=True)

    # Write palette background colors
    (values_out / "colors_palette_icons.xml").write_text(build_colors_xml(palettes), encoding="utf-8")

    # Normalize 31 monochrome drawables to 0.64 safe zone
    for day in range(1, 32):
        dd = f"{day:02d}"
        (drawable_out / f"ic_day_{dd}_mono.xml").write_text(
            build_mono_xml(digits[day]), encoding="utf-8"
        )

    # Generate 14 x 31 = 434 palette-aware daily foreground + adaptive mipmap XMLs
    generated_count = 0
    for p in palettes:
        code = p["code"]
        for day in range(1, 32):
            dd = f"{day:02d}"
            (drawable_out / f"ic_day_{code}_{dd}.xml").write_text(
                build_foreground_xml(p, digits[day]), encoding="utf-8"
            )
            (mipmap_out / f"ic_launcher_day_{code}_{dd}.xml").write_text(
                build_adaptive_mipmap_xml(code, dd), encoding="utf-8"
            )
            generated_count += 1

    if args.write_manifest:
        patch_manifest_aliases(Path(args.write_manifest), palettes)

    print(
        f"Generated {len(palettes)} palettes x 31 days = {generated_count} daily palette icons "
        f"(foreground + adaptive mipmap + 31 mono + colors) into {res_dir}"
    )
    if args.write_manifest:
        print(f"Updated 434 .DayIcon_{{code}}_{{dd}} aliases in {args.write_manifest}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
