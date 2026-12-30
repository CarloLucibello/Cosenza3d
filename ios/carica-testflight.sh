#!/usr/bin/env bash
set -euo pipefail

archive=${1:?Indica il percorso dell’archivio .xcarchive}
: "${APPLE_TEAM_ID:?Manca la variabile APPLE_TEAM_ID}"
: "${APPLE_ASC_KEY_ID:?Manca la variabile APPLE_ASC_KEY_ID}"
: "${APPLE_ASC_ISSUER_ID:?Manca la variabile APPLE_ASC_ISSUER_ID}"
: "${APPLE_ASC_KEY_P8:?Manca il secret APPLE_ASC_KEY_P8}"
test -r "$archive/Info.plist"

umask 077
temp=$(mktemp -d "${TMPDIR:-/tmp}/cosenza3d-testflight.XXXXXX")
trap 'rm -rf -- "$temp"' EXIT
key="$temp/AuthKey_${APPLE_ASC_KEY_ID}.p8"
options="$temp/export.plist"
printf '%s\n' "$APPLE_ASC_KEY_P8" > "$key"
unset APPLE_ASC_KEY_P8

plutil -create xml1 "$options"
plutil -insert method -string app-store-connect "$options"
plutil -insert destination -string export "$options"
plutil -insert signingStyle -string automatic "$options"
plutil -insert teamID -string "$APPLE_TEAM_ID" "$options"
plutil -insert manageAppVersionAndBuildNumber -bool NO "$options"

xcodebuild -exportArchive -archivePath "$archive" \
  -exportPath "$temp/export" -exportOptionsPlist "$options" \
  -allowProvisioningUpdates -authenticationKeyPath "$key" \
  -authenticationKeyID "$APPLE_ASC_KEY_ID" -authenticationKeyIssuerID "$APPLE_ASC_ISSUER_ID"

ipas=("$temp/export/"*.ipa)
if [[ ${#ipas[@]} -ne 1 || ! -f ${ipas[0]} ]]; then
  echo 'Xcode deve esportare un solo file IPA.' >&2
  exit 1
fi
API_PRIVATE_KEYS_DIR="$temp" xcrun altool --upload-app -t ios -f "${ipas[0]}" \
  --apiKey "$APPLE_ASC_KEY_ID" --apiIssuer "$APPLE_ASC_ISSUER_ID"
