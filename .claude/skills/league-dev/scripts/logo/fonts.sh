#!/usr/bin/env bash
# يحمّل الخطوط العربية من npm (@expo-google-fonts) لأن github raw و fonts.gstatic ممكن يكونون محجوبين من الجلسة
set -e
D="${LOGO_FONTS:-$HOME/.cache/league-fonts}"; mkdir -p "$D"; cd "$D"
for f in marhey lalezar kufam reem-kufi aref-ruqaa rakkas el-messiri cairo noto-kufi-arabic amiri; do
  ls -d expo-google-fonts-$f-* >/dev/null 2>&1 && continue
  t=$(npm pack @expo-google-fonts/$f --silent 2>/dev/null | tail -1) && mkdir -p "${t%.tgz}" && tar -xzf "$t" -C "${t%.tgz}"
done
pip install --quiet --break-system-packages uharfbuzz fonttools pillow 2>/dev/null || true
echo "$D"
