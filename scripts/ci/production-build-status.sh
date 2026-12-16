#!/usr/bin/env bash
# Checks whether a production Android build exists for the current native fingerprint.
# Production builds run on the GitHub runner (Gradle), which EAS doesn't list, so each one is
# recorded as a GitHub deployment to the `play-production` environment, with the runtime version in
# its payload (record-production-build.sh). A deployment is created only once the build is on Google
# Play, so a failed or cancelled build leaves none and the next push rebuilds.
# Needs GH_TOKEN (deployments: read) and GITHUB_REPOSITORY.
# Writes to $GITHUB_OUTPUT:
#   runtime_version     fingerprint-based runtime version of the current commit
#   has_build           true if a build for it is on Google Play. When true, no new build is needed
#                       and JS changes ship as an OTA update.
set -euo pipefail

ENVIRONMENT=play-production
RUNTIME_VERSION=$(npx expo-updates runtimeversion:resolve --platform android | tail -n 1 | jq -r '.runtimeVersion')

HAS_BUILD=$(gh api "repos/$GITHUB_REPOSITORY/deployments?environment=$ENVIRONMENT&task=build&per_page=100" |
  jq --arg rv "$RUNTIME_VERSION" '[.[] | select(.payload.runtime_version == $rv)] | length > 0')

echo "Runtime version: $RUNTIME_VERSION"
echo "Has build: $HAS_BUILD"

{
  echo "runtime_version=$RUNTIME_VERSION"
  echo "has_build=$HAS_BUILD"
} >> "${GITHUB_OUTPUT:-/dev/stdout}"
