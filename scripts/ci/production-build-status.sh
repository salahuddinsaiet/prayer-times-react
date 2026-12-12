#!/usr/bin/env bash
# Checks whether a production Android build exists for the current native fingerprint.
# Production builds run on the GitHub runner (`eas build --local`), which EAS doesn't list, so each
# one is recorded as a GitHub deployment to the `play-production` environment, with the runtime
# version in its payload (record-production-build.sh).
# Needs GH_TOKEN (deployments: read) and GITHUB_REPOSITORY.
# Writes to $GITHUB_OUTPUT:
#   runtime_version     fingerprint-based runtime version of the current commit
#   has_active_build    true if a build for it is in progress or finished. When true, no new build
#                       is needed and JS changes ship as an OTA update (a build still in progress
#                       fetches the update once installed). A failed build doesn't count.
set -euo pipefail

ENVIRONMENT=play-production
RUNTIME_VERSION=$(npx expo-updates runtimeversion:resolve --platform android | tail -n 1 | jq -r '.runtimeVersion')

DEPLOYMENT_IDS=$(gh api "repos/$GITHUB_REPOSITORY/deployments?environment=$ENVIRONMENT&task=build&per_page=100" |
  jq -r --arg rv "$RUNTIME_VERSION" '.[] | select(.payload.runtime_version == $rv) | .id')

# A deployment with no status yet was just created by a build that is starting.
STATES=""
for ID in $DEPLOYMENT_IDS; do
  STATE=$(gh api "repos/$GITHUB_REPOSITORY/deployments/$ID/statuses?per_page=1" --jq '.[0].state // "none"')
  STATES="$STATES $STATE"
done

HAS_ACTIVE_BUILD=false
if echo "$STATES" | tr ' ' '\n' | grep -qxE 'none|queued|pending|in_progress|success'; then
  HAS_ACTIVE_BUILD=true
fi

echo "Runtime version: $RUNTIME_VERSION"
echo "Build states:${STATES:- (none)}"
echo "Has active build: $HAS_ACTIVE_BUILD"

{
  echo "runtime_version=$RUNTIME_VERSION"
  echo "has_active_build=$HAS_ACTIVE_BUILD"
} >> "${GITHUB_OUTPUT:-/dev/stdout}"
