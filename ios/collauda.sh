#!/usr/bin/env bash
set -euo pipefail

app=${1:?Indica il percorso dell’app compilata per il simulatore}
out=${2:?Indica la cartella delle catture}
mkdir -p "$out"
device=$(xcrun simctl list devices available -j | jq -er '
  [.devices | to_entries[] | select(.key | contains(".iOS-")) | .value[] |
  select(.name | startswith("iPhone"))] | first | .udid
')
bundle=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
xcrun simctl bootstatus "$device" -b
xcrun simctl status_bar "$device" override --time '9:41' --dataNetwork wifi --wifiMode active --wifiBars 3 --batteryState charged --batteryLevel 100
xcrun simctl install "$device" "$app"
data=$(xcrun simctl get_app_container "$device" "$bundle" data)
report="$data/Documents/collaudo.txt"
rm -f "$report"
xcrun simctl launch "$device" "$bundle" --collaudo
trap 'xcrun simctl terminate "$device" "$bundle" || true' EXIT

for _ in {1..100}; do
  if [[ -f "$report" ]]; then break; fi
  sleep 1
done

xcrun simctl io "$device" screenshot "$out/iphone.png"
if [[ -f "$report" ]]; then
  cp "$report" "$out/risultato.txt"
else
  echo 'Il gioco non ha restituito un risultato' > "$out/risultato.txt"
fi
cat "$out/risultato.txt"
test "$(cat "$out/risultato.txt")" = OK
xcrun simctl openurl "$device" 'cosenza3d://gioco'
