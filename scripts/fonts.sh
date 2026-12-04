#!/usr/bin/env bash
# Rebuild src/fonts from the upstream variable fonts (google/fonts, OFL): pin the axes ma doesn't use,
# keep the ones it does (Fraunces: opsz, wght 300-700; Instrument Sans: wght 400-700), subset to
# Latin and the punctuation and arrows ma uses, and write woff2. Needs fonttools and brotli.
#   scripts/fonts.sh [WORKDIR]
set -euo pipefail
out=$(cd "$(dirname "$0")/.." && pwd)/src/fonts
work=${1:-$(mktemp -d)}
cd "$work"
base=https://raw.githubusercontent.com/google/fonts/main/ofl
curl -sSLo fr.src.ttf "$base/fraunces/Fraunces%5BSOFT,WONK,opsz,wght%5D.ttf"
curl -sSLo fri.src.ttf "$base/fraunces/Fraunces-Italic%5BSOFT,WONK,opsz,wght%5D.ttf"
curl -sSLo is.src.ttf "$base/instrumentsans/InstrumentSans%5Bwdth,wght%5D.ttf"
curl -sSLo "$out/Fraunces-OFL.txt" "$base/fraunces/OFL.txt"
curl -sSLo "$out/InstrumentSans-OFL.txt" "$base/instrumentsans/OFL.txt"
fonttools varLib.instancer -q fr.src.ttf SOFT=0 WONK=0 wght=300:700 -o fr.ttf
fonttools varLib.instancer -q fri.src.ttf SOFT=0 WONK=0 wght=300:700 -o fri.ttf
fonttools varLib.instancer -q is.src.ttf wdth=100 wght=400:700 -o is.ttf
U="U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2013-2014,U+2018-201E,U+2022,U+2026,U+2032-2033,U+2039-203A,U+20AC,U+2122,U+2190-2193,U+2212"
F="kern,liga,calt,tnum,lnum,smcp,c2sc,ccmp,locl,mark,mkmk"
for p in fr.ttf:Fraunces.woff2 fri.ttf:Fraunces-Italic.woff2 is.ttf:InstrumentSans.woff2; do
  pyftsubset "${p%%:*}" --unicodes="$U" --layout-features="$F" --flavor=woff2 --output-file="$out/${p##*:}"
done
ls -la "$out"
