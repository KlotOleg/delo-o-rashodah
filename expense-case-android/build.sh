#!/usr/bin/env bash
set -euo pipefail

project="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
web="$(cd "$project/../expense-case" && pwd)"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
if [[ -z "$sdk" ]]; then
  printf '%s\n' 'Set ANDROID_SDK_ROOT to a local Android SDK with platform 35 and build tools 35.0.0.' >&2
  exit 1
fi
tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
output="${1:-$project/dist/delo-o-rashodah-0.2.1.apk}"
output="$(realpath -m "$output")"
keystore="${EXPENSE_CASE_TEST_KEYSTORE:-$project/.signing/debug.keystore}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/assets/www/vendor" "$work/classes" "$work/dex" "$(dirname "$output")"

for asset in investigation.js rank-epaulettes.png recurring.js career.js career.css medals-{1..4}.png app.js export-files.js profiles.js settings.js notebook.js reports.js style.css reminders.js portraits.webp portraits-extra.webp portraits-women.webp portraits-men.webp portraits-animals.webp portrait-unknown.png portrait-pets.png caveat-cyrillic.woff2 caveat-LICENSE.txt; do
  cp "$web/$asset" "$work/assets/www/"
done
cp "$web/vendor/"*.js "$web/vendor/"*.txt "$work/assets/www/vendor/"
cp -r "$project/fonts" "$work/assets/www/"
sed 's|<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/[^"]*">|<link rel="stylesheet" href="fonts/local.css">|' "$web/index.html" > "$work/assets/www/index.html"

"$tools/aapt2" compile --dir "$project/src/main/res" -o "$work/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest "$project/src/main/AndroidManifest.xml" \
  -A "$work/assets" --java "$work/generated" -o "$work/unsigned.apk" "$work/resources.zip"

sources=("$project"/src/main/java/ru/delorashodov/app/*.java "$work/generated/ru/delorashodov/app/R.java")
if [[ -n "${EXPENSE_CASE_ECJ_JAR:-}" ]]; then
  java -jar "$EXPENSE_CASE_ECJ_JAR" -8 -nowarn -encoding UTF-8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$work/classes" "${sources[@]}"
else
  javac -source 8 -target 8 -Xlint:-options -encoding UTF-8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$work/classes" "${sources[@]}"
fi
(cd "$work/classes" && zip -q -r "$work/classes.jar" .)
"$tools/d8" --min-api 26 --lib "$platform" --output "$work/dex" "$work/classes.jar"
(cd "$work/dex" && zip -q "$work/unsigned.apk" classes.dex)
"$tools/zipalign" -f -p 4 "$work/unsigned.apk" "$work/aligned.apk"

if [[ ! -f "$keystore" ]]; then
  mkdir -p "$(dirname "$keystore")"
  (umask 077; keytool -genkeypair -alias androiddebugkey -keystore "$keystore" -storepass android -keypass android \
    -dname 'CN=Expense Case Android Test' -keyalg RSA -keysize 2048 -validity 10000 -storetype PKCS12)
fi
"$tools/apksigner" sign --ks "$keystore" --ks-key-alias androiddebugkey --ks-pass pass:android --out "$output" "$work/aligned.apk"
"$tools/apksigner" verify "$output"
rm -f "$output.idsig"
printf 'APK: %s\n' "$output"
