#!/usr/bin/env bash
# Rebuild src/fonts from IBM's own npm packages of IBM Plex (SIL OFL 1.1, Reserved Font Name "Plex").
# The files are IBM's, unaltered: nothing is cut, pinned or renamed here, so the reserved name is
# theirs to keep. ma takes only the weights its CSS uses, in IBM's "Latin1" split, and the "Pi" split
# (arrows and other signs) in Regular only, which src/styles/fonts.css declares for every weight.
# Needs npm and the registry. `npm pack` runs none of the packages' scripts (they have a telemetry one).
#   scripts/fonts.sh
set -euo pipefail
out=$(cd "$(dirname "$0")/.." && pwd)/src/fonts
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
rm -f "$out"/IBMPlex*

fetch() { # family version sha256-of-the-tarball weight...
  local family=$1 version=$2 sum=$3 pkg weight
  shift 3
  pkg=@ibm/plex-${family,,}
  (cd "$work" && npm pack --silent "$pkg@$version" >/dev/null)
  local tgz=$work/ibm-plex-${family,,}-$version.tgz
  echo "$sum  $tgz" | sha256sum --check --quiet
  mkdir "$work/$family"
  tar -xzf "$tgz" -C "$work/$family"
  local from=$work/$family/package/fonts/split/woff2
  for weight in "$@"; do cp "$from/IBMPlex$family-$weight-Latin1.woff2" "$out/"; done
  cp "$from/IBMPlex$family-Regular-Pi.woff2" "$out/"
  cp "$work/$family/package/LICENSE.txt" "$out/IBMPlex-OFL.txt"   # the same text in all three
}

fetch Serif 2.0.0 91725e9b2d2928fa26cced4b64b06791c11b089846d021fb925345ebd461f2a7 Regular Italic Bold
fetch Sans 2.0.0 2d3fe0bd0261a1941562bf9b793436ca66d97e334759ca316178d1b84cd2cf59 Regular Medium SemiBold
fetch Mono 2.5.0 55b5ffcfcd5e9db36ef2070b2b07a573434ca02c6f3be2b921c0b88fff29acad Regular Medium SemiBold
ls -l "$out"
