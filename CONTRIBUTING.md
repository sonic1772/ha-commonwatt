# Contributing

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>: <short summary in English, imperative>

<optional body: what and why>
```

| Type | Use for | Version bump |
| --- | --- | --- |
| `feat` | a new feature | minor (0.**x**.0) |
| `fix` | a bug fix | patch (0.0.**x**) |
| `docs` | documentation only | – |
| `test` | tests only | – |
| `refactor` | code change without new behaviour | – |
| `ci` | GitHub Actions, tooling | – |
| `chore` | maintenance, dependencies | – |

A breaking change gets a `!` after the type (`feat!: …`) and a `BREAKING CHANGE:` line in the body. Before 1.0.0 it bumps the minor version.

## Releasing

1. Move the entries under `## [Unreleased]` in `CHANGELOG.md` to a new version section with today's date and update the links at the bottom.
2. Set the same version in `custom_components/commonwatt/manifest.json`.
3. Commit: `chore: release vX.Y.Z`.
4. Push to `main`, then either run **Actions → Release → Run workflow** (tags the current `main` with the manifest version) or push a tag `vX.Y.Z` yourself.

The *Release* workflow checks that the tag matches the manifest version and publishes a GitHub release with the changelog section as release notes. HACS offers the new version to users from that release.

## Tests

```
pip install -r requirements_test.txt
pytest
```
