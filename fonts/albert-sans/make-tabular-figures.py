"""Adds the `tnum` (tabular figures) feature to the four Albert Sans faces the site serves.

Why it exists: `font-variant-numeric: tabular-nums` (`theme.css`, the rule for `table`, `time`, `kbd` and
`[data-numerals]`) asks the font for its `tnum` feature, and Albert Sans has none: the family's source (Google Fonts,
`ofl/albertsans`, version 1.025) holds no tabular digit glyph at all, so Fontsource's subset, which keeps what the
source has, cannot hold one either. In those faces a `1` is half as wide as a `0`. DESIGN.md's rule "numerals have one
width where numbers stand under one another or change in place" needs the feature, so this script makes it.

What it does, for each face:

1. Copies the ten digit glyphs (U+0030 to U+0039) as `zero.tf` to `nine.tf` and puts the copy of each in an advance
   as wide as the widest digit of that face: the outline moves by half of the extra width, so the digit keeps the side
   bearings its designer gave it and stands in the middle of the wider box. The copies have no kerning, which is what
   keeps their widths equal wherever they stand.
2. Registers one single substitution lookup (`zero` to `zero.tf`, and so on) under a new `tnum` feature of GSUB, and
   lists the feature in every language system of every script, because a language system that is written out does not
   inherit the default one's features. The feature list stays sorted by tag, and every index that follows the new
   record is moved up.
3. Writes the face as WOFF2 under the same file name Fontsource gives it.

Nothing else changes: the glyphs, metrics, kerning (GPOS), `liga`, `ccmp`, `frac`, `locl`, the name table (the family
stays `Albert Sans`) and the hinting tables are the Fontsource ones, and `check_face` stops the run when one is not.
Albert Sans is under the SIL Open Font License 1.1, which allows a modified copy; it declares no Reserved Font Name,
and `OFL.txt` beside the output holds its copyright notice and the licence, which a copy must keep.

Run it from the project's root, after `pnpm install` (the input is `@fontsource/albert-sans` in `node_modules`), with
Python 3.10 or newer and the two packages below, in a virtual environment outside the project, so that no tool of the
project walks it:

    python3 -m venv "$TMPDIR/albert-sans-venv"
    "$TMPDIR/albert-sans-venv/bin/pip" install fonttools==4.69.1 brotli==1.2.1
    "$TMPDIR/albert-sans-venv/bin/python" -I fonts/albert-sans/make-tabular-figures.py

The output is the same on every run: the timestamp of the font's `head` table is kept, and nothing else varies. The
unit test `lib/tabular-figures.test.ts` reads the committed files and fails when one loses `tnum`.
"""

from __future__ import annotations

import copy
import sys
from pathlib import Path

from fontTools.otlLib.builder import buildLookup, buildSingleSubstSubtable
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables

#: The project's root, two folders above this file.
PROJECT_ROOT = Path(__file__).resolve().parents[2]

#: Where Fontsource keeps the faces: the input.
SOURCE_FOLDER = PROJECT_ROOT / "node_modules" / "@fontsource" / "albert-sans" / "files"

#: Where the modified faces go: beside this script.
OUTPUT_FOLDER = Path(__file__).resolve().parent

#: The faces the site serves (`blume.config.ts`), named as Fontsource names them.
FACES = (
    "albert-sans-latin-400-normal.woff2",
    "albert-sans-latin-400-italic.woff2",
    "albert-sans-latin-500-normal.woff2",
    "albert-sans-latin-600-normal.woff2",
)

#: The characters that get a tabular copy: the ten digits.
DIGITS = "0123456789"

#: What a tabular copy's glyph name ends with.
TABULAR_SUFFIX = ".tf"

#: The tag of the feature `font-variant-numeric: tabular-nums` asks for.
TABULAR_FEATURE = "tnum"

#: The value of a language system's required-feature index when it has none.
NO_REQUIRED_FEATURE = 0xFFFF

#: The tables that must come out byte for byte as they went in: nothing of them is touched here.
UNTOUCHED_TABLES = ("GPOS", "GDEF", "name", "STAT", "gasp", "prep", "OS/2")


def add_tabular_digits(font: TTFont) -> dict[str, str]:
    """Adds a tabular copy of each digit glyph, all with the advance of the widest digit.

    Called by `build_face` once for each face.

    Args:
        font: The face; it gains ten glyphs, at the end of its glyph order.

    Returns:
        The substitution each copy stands for, from the digit's glyph name to its tabular copy's name.

    Raises:
        ValueError: When a digit is a composite glyph, which a translation of coordinates cannot move.
    """
    cmap = font.getBestCmap()
    glyph_table = font["glyf"]
    metrics = font["hmtx"]
    digit_names = [cmap[ord(digit)] for digit in DIGITS]
    widest_advance = max(metrics[name][0] for name in digit_names)
    substitutions: dict[str, str] = {}
    for digit_name in digit_names:
        glyph = copy.deepcopy(glyph_table[digit_name])
        # A composite digit holds offsets of other glyphs, not coordinates of its own
        if glyph.isComposite():
            raise ValueError(f"{digit_name} is a composite glyph")
        advance = metrics[digit_name][0]
        # Whole font units only, so the copy stays a TrueType outline of integers; an odd gap leaves the extra unit right
        shift = (widest_advance - advance) // 2
        glyph.coordinates.translate((shift, 0))
        glyph.recalcBounds(glyph_table)
        tabular_name = digit_name + TABULAR_SUFFIX
        glyph_table[tabular_name] = glyph
        # The left side bearing of a TrueType glyph is its xMin
        metrics[tabular_name] = (widest_advance, glyph.xMin)
        substitutions[digit_name] = tabular_name
    font.setGlyphOrder(glyph_table.glyphOrder)
    return substitutions


def register_tabular_feature(font: TTFont, substitutions: dict[str, str]) -> None:
    """Lists a `tnum` feature in GSUB that swaps each digit for its tabular copy.

    Called by `build_face` once for each face, after `add_tabular_digits`.

    Args:
        font: The face, whose GSUB table gains one lookup and one feature record.
        substitutions: The digit glyphs and their tabular copies.

    Raises:
        ValueError: When the face already has a `tnum` feature, in which case this script has nothing to add.
    """
    gsub = font["GSUB"].table
    feature_records = gsub.FeatureList.FeatureRecord
    # A font that has the feature needs no copy of it, and a second one would be ambiguous
    if any(record.FeatureTag == TABULAR_FEATURE for record in feature_records):
        raise ValueError("the face already has a tnum feature")

    # The lookup goes last, so no lookup index of an existing feature moves
    lookup = buildLookup([buildSingleSubstSubtable(substitutions)])
    gsub.LookupList.Lookup.append(lookup)
    gsub.LookupList.LookupCount = len(gsub.LookupList.Lookup)
    lookup_index = gsub.LookupList.LookupCount - 1

    feature = otTables.Feature()
    feature.FeatureParams = None
    feature.LookupListIndex = [lookup_index]
    feature.LookupCount = 1
    record = otTables.FeatureRecord()
    record.FeatureTag = TABULAR_FEATURE
    record.Feature = feature
    # The records stay sorted by tag: the new one goes after every record whose tag is not greater than its own
    position = sum(1 for other in feature_records if other.FeatureTag <= TABULAR_FEATURE)
    feature_records.insert(position, record)
    gsub.FeatureList.FeatureCount = len(feature_records)

    # Every record from the new one's place on moved one up, and each language system must say so
    for script_record in gsub.ScriptList.ScriptRecord:
        script = script_record.Script
        language_systems = [language.LangSys for language in script.LangSysRecord]
        if script.DefaultLangSys is not None:
            language_systems.append(script.DefaultLangSys)
        for language_system in language_systems:
            moved = [
                index + 1 if index >= position else index
                for index in language_system.FeatureIndex
            ]
            language_system.FeatureIndex = sorted([*moved, position])
            language_system.FeatureCount = len(language_system.FeatureIndex)
            required = language_system.ReqFeatureIndex
            if required != NO_REQUIRED_FEATURE and required >= position:
                language_system.ReqFeatureIndex = required + 1


def build_face(source: Path, output: Path) -> None:
    """Writes one face with its tabular digits.

    Called by `main` for each of `FACES`.

    Args:
        source: Fontsource's WOFF2 file of the face.
        output: Where the modified WOFF2 file goes.
    """
    # recalcTimestamp=False keeps the head table's date, so that two runs write the same bytes; recalcBBoxes=False keeps
    # the bounding boxes of the head, hhea and maxp tables as they are (the copies lie inside them)
    font = TTFont(source, recalcTimestamp=False, recalcBBoxes=False)
    substitutions = add_tabular_digits(font)
    register_tabular_feature(font, substitutions)
    font.flavor = "woff2"
    font.save(output)


def check_face(source: Path, output: Path) -> None:
    """Stops the run when a written face differs from its source in anything but the tabular digits and `tnum`.

    Called by `main` after `build_face`.

    Args:
        source: Fontsource's WOFF2 file of the face.
        output: The file `build_face` wrote.

    Raises:
        AssertionError: With the first difference found.
    """
    before = TTFont(source)
    after = TTFont(output)
    order_before = before.getGlyphOrder()
    order_after = after.getGlyphOrder()
    assert order_after[: len(order_before)] == order_before, "an existing glyph moved"
    assert len(order_after) == len(order_before) + len(DIGITS), "not ten new glyphs"
    assert after.getBestCmap() == before.getBestCmap(), "the character map changed"
    for name in order_before:
        assert after["hmtx"][name] == before["hmtx"][name], f"metrics of {name} changed"
        old_glyph, new_glyph = before["glyf"][name], after["glyf"][name]
        assert old_glyph.getCoordinates(before["glyf"]) == new_glyph.getCoordinates(after["glyf"]), f"outline of {name} changed"
    for tag in UNTOUCHED_TABLES:
        assert after.getTableData(tag) == before.getTableData(tag), f"table {tag} changed"
    tags_before = {record.FeatureTag for record in before["GSUB"].table.FeatureList.FeatureRecord}
    tags_after = {record.FeatureTag for record in after["GSUB"].table.FeatureList.FeatureRecord}
    assert tags_after == tags_before | {TABULAR_FEATURE}, "the feature tags are not the old ones and tnum"
    widths = {after["hmtx"][name + TABULAR_SUFFIX][0] for name in (after.getBestCmap()[ord(digit)] for digit in DIGITS)}
    assert len(widths) == 1, f"the tabular digits have {len(widths)} widths"


def main() -> int:
    """Builds and checks the four faces.

    Returns:
        The process's exit status: 0 when every face is written and checked.
    """
    for face in FACES:
        build_face(SOURCE_FOLDER / face, OUTPUT_FOLDER / face)
        check_face(SOURCE_FOLDER / face, OUTPUT_FOLDER / face)
        print(f"wrote {face}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
