#!/usr/bin/env bash
set -euo pipefail

archive=${1:?Indica il percorso dell’archivio .xcarchive}
build_number="${GITHUB_RUN_NUMBER:-1}.${GITHUB_RUN_ATTEMPT:-1}"
xcodebuild -project ios/native/App/App.xcodeproj -scheme App \
  -configuration Release -destination 'generic/platform=iOS' \
  -derivedDataPath "$(dirname "$archive")/ios-build" -archivePath "$archive" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO "MARKETING_VERSION=${VITE_VERSION:-1.0}" \
  "CURRENT_PROJECT_VERSION=$build_number" "DEVELOPMENT_TEAM=${APPLE_TEAM_ID:-}" archive
