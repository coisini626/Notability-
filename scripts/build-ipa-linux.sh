#!/usr/bin/env bash
# Build an unsigned (ad-hoc signed binary) iOS .ipa on Linux, without Xcode.
# Needs: clang, ld64.lld (LLVM lld), python3, zip, node_modules/pdfjs-dist, and an iOS SDK.
#   IOS_SDK=/path/to/iPhoneOS16.5.sdk BUILD_NUMBER=7 scripts/build-ipa-linux.sh
set -euo pipefail
cd "$(dirname "$0")/.."

SDK="${IOS_SDK:-$PWD/.sdk/iPhoneOS16.5.sdk}"
MIN_IOS="15.0"
BUILD_NUMBER="${BUILD_NUMBER:-1}"
OUT="build-linux"
APP="$OUT/Payload/Moji.app"

CLANG="${CLANG:-clang}"
LD64="${LD64:-}"
if [ -z "$LD64" ]; then
  for c in ld64.lld ld64.lld-20 ld64.lld-19 ld64.lld-18 ld64.lld-17; do
    if command -v "$c" >/dev/null 2>&1; then LD64="$c"; break; fi
  done
fi
[ -n "$LD64" ] || { echo "ld64.lld not found (install the lld package)"; exit 1; }
[ -d "$SDK" ] || { echo "iOS SDK not found at $SDK"; exit 1; }

SDK_VERSION=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['Version'])" "$SDK/SDKSettings.json")
echo "SDK $SDK_VERSION at $SDK, linker $LD64"

rm -rf "$OUT"
mkdir -p "$APP/www/lib/pdfjs"

"$CLANG" -target "arm64-apple-ios$MIN_IOS" -isysroot "$SDK" \
  -fobjc-arc -O2 -Wall -Wextra -Wno-unused-parameter \
  -c native/main.m -o "$OUT/main.o"

"$LD64" -arch arm64 -platform_version ios "$MIN_IOS" "$SDK_VERSION" -syslibroot "$SDK" \
  -o "$APP/Moji" "$OUT/main.o" \
  -framework Foundation -framework UIKit -framework WebKit -framework Vision -framework CoreGraphics \
  -lobjc -lSystem -dead_strip -adhoc_codesign

python3 scripts/make-plist.py "$APP/Info.plist" "$BUILD_NUMBER" "$SDK_VERSION"
printf 'APPL????' > "$APP/PkgInfo"
cp native/icons/*.png "$APP/"
cp src/index.html "$APP/www/index.html"
cp node_modules/pdfjs-dist/build/pdf.min.js node_modules/pdfjs-dist/build/pdf.worker.min.js "$APP/www/lib/pdfjs/"

chmod 755 "$APP/Moji"
(cd "$OUT" && rm -f Moji-unsigned.ipa && zip -qry -X Moji-unsigned.ipa Payload)
ls -lh "$OUT/Moji-unsigned.ipa"
