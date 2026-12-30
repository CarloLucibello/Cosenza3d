#!/usr/bin/env bash
# Installs the debug build on the connected phone or emulator, tries the game and collects the captures.
set -euo pipefail

apks=${1:?Indica la cartella degli APK compilati}
out=${2:?Indica la cartella delle catture}
bundle=io.github.carlolucibello.cosenza3d
mkdir -p "$out"
for apk in app-debug app-debug-androidTest; do
  adb install -r "$(find "$apks" -name "$apk.apk")"
done
adb logcat -c || true
adb logcat > "$out/logcat.txt" &
trap 'kill %1 2>/dev/null || true' EXIT
adb shell am instrument -w "$bundle.test/androidx.test.runner.AndroidJUnitRunner" | tee "$out/risultato.txt" || true
for name in $(adb shell run-as "$bundle" ls files | tr -d '\r' | grep '\.png$'); do
  adb exec-out run-as "$bundle" cat "files/$name" > "$out/$name"
done
# am instrument exits with 0 even when a test fails.
grep -q '^OK (' "$out/risultato.txt"
