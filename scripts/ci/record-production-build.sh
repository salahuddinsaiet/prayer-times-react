#!/usr/bin/env bash
# Records a production build as a GitHub deployment to the `play-production` environment, so
# production-build-status.sh can tell which native fingerprints already have a build.
# Needs GH_TOKEN (deployments: write), GITHUB_REPOSITORY and GITHUB_SHA.
#   record-production-build.sh start <runtime_version>
#       Creates the deployment, marks it in progress and writes deployment_id to $GITHUB_OUTPUT.
#   record-production-build.sh finish <deployment_id> <success|failure>
#       Sets the outcome. A failed build no longer counts, so the next push to main rebuilds.
set -euo pipefail

ENVIRONMENT=play-production

case "${1:-}" in
  start)
    RUNTIME_VERSION=$2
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
    gh api "repos/$GITHUB_REPOSITORY/deployments/$DEPLOYMENT_ID/statuses" -f state=in_progress --silent
    echo "Recorded deployment $DEPLOYMENT_ID for runtime $RUNTIME_VERSION"
    echo "deployment_id=$DEPLOYMENT_ID" >> "${GITHUB_OUTPUT:-/dev/stdout}"
    ;;
  finish)
    gh api "repos/$GITHUB_REPOSITORY/deployments/$2/statuses" -f state="$3" --silent
    echo "Marked deployment $2 as $3"
    ;;
  *)
    echo "Usage: $0 start <runtime_version> | finish <deployment_id> <success|failure>" >&2
    exit 1
    ;;
esac
