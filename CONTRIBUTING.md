# Contributing

Only the maintainer ([@Arbeitr](https://github.com/Arbeitr)) commits to and merges into `main` and `dev`. Everyone else contributes through pull requests.

## Workflow

1. Open an issue first for bigger changes.
2. Outside contributors fork the repository; invited collaborators push a branch to the repository.
3. Branch from `dev`, using the naming scheme below.
4. Open a pull request into `dev`. CI must pass (`pnpm lint`, `pnpm test:int`, and the other required checks) and the maintainer must approve.
5. The maintainer merges `dev` into `main` for releases.

## Branch naming

Branches are named `<prefix>/<short-kebab-case-description>`, for example `feature/template-export-pdf`.

| Prefix | Use for |
|--------|---------|
| `feature/` | New functionality |
| `fix/` | Bug fixes |
| `docs/` | Documentation only |
| `chore/` | Tooling, dependencies, housekeeping |
| `ci/` | CI/workflow changes |
| `refactor/` | Code changes without behavior change |
| `test/` | Tests only |
| `agents/` | AI coding agent branches |
| `dependabot/` | Created by Dependabot only |

The CI job `Branch name` (required status check on `main`/`dev`) enforces this pattern: `^(feature|fix|docs|chore|ci|refactor|test|agents|dependabot)/[A-Za-z0-9._/-]+$`. (GitHub's `branch_name_pattern` ruleset rule is unavailable on personal-account repositories.) Keep the table and the workflow in sync.

`main` and `dev` are protected by the `protect-main-dev` ruleset (definition in [`.github/rulesets/`](./.github/rulesets)): pull request required, code-owner review, passing status checks, no force pushes or deletion.

## Releases

Merging into `main` releases automatically: once CI passes, the `release` job pushes both images to GHCR and creates a `vYYYY.M.N` tag and GitHub release ([`scripts/release.sh`](./scripts/release.sh) decides). Documentation-only changes produce none. Don't create `v*` tags by hand; the tags are the only source of truth for version numbers. Add new blocking CI jobs to the `release` job's `needs`.

## Security

Report vulnerabilities privately as described in [SECURITY.md](./SECURITY.md).
