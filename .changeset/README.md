# Changesets

Every PR into `develop` (and every hotfix PR into `main`) needs a changeset: a small file here
saying how the version changes and what to put in `CHANGELOG.md`. CI (`ci-test.yml`) fails the PR
without one. Pending changesets are collected into the Release PR on `main`.

```bash
npx changeset          # pick the bump, write a one-line summary for the changelog
npx changeset --empty  # chores with nothing for users (CI, docs, refactors)
```

Changelog entries link the PR that added each changeset and its author
(`@changesets/changelog-github`). It looks them up on GitHub, so `changeset version` needs a
token; run it locally as:

```bash
GITHUB_TOKEN=$(gh auth token) npx changeset version
```

## Bump rules

- **patch** — fixes and small tweaks
- **minor** — new features
- **major** — big redesigns, or dropping support for something

## Never tag or release on GitHub

The package is `private` and `privatePackages.tag` is `false`, so Changesets never creates a git
tag. Never add a GitHub Release step either: the legacy v3.0.0 APK polls GitHub
`releases/latest` and would prompt its users to update.
