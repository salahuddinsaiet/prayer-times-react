#!/usr/bin/env bash
# Records a finished production build as a GitHub deployment to the `play-production` environment,
# so production-build-status.sh can tell which native fingerprints already have a build.
# Run only after the bundle is uploaded to Google Play: a deployment means the build is on Play.
# A build that fails or is cancelled is never recorded, so the next push to main rebuilds.
# Needs GH_TOKEN (deployments: write), GITHUB_REPOSITORY and GITHUB_SHA.
#   record-production-build.sh <runtime_version>
set -euo pipefail

ENVIRONMENT=play-production
RUNTIME_VERSION=${1:?Usage: $0 <runtime_version>}

# required_contexts is empty so the deployment doesn't wait on the commit's checks.
DEPLOYMENT_ID=$(jq -n --arg ref "$GITHUB_SHA" --arg env "$ENVIRONMENT" --arg rv "$RUNTIME_VERSION" '{
    ref: $ref,
    environment: $env,
    task: "build",
    auto_merge: false,
    required_contexts: [],
    production_environment: true,
    description: "Production build for runtime \($rv)",
    payload: { runtime_version: $rv }
  }' |
  gh api "repos/$GITHUB_REPOSITORY/deployments" --input - --jq '.id')
echo "Recorded deployment $DEPLOYMENT_ID for runtime $RUNTIME_VERSION"

# Only for the GitHub UI: the deployment alone already counts as a build.
gh api "repos/$GITHUB_REPOSITORY/deployments/$DEPLOYMENT_ID/statuses" -f state=success --silent
