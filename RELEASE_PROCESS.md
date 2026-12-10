# Release process

## Rename the `## [Unreleased]` section in [CHANGELOG.md](CHANGELOG.md) to the new version

`feature-implement` writes each feature's entry into `## [Unreleased]` as it ships, so by release time the section should already hold everything notable. Rename it to `## [Vx.y.z] - <today's date>` and start a fresh empty `## [Unreleased]` above it. Only author new entries from scratch if something shipped without going through `feature-implement` (e.g. a standalone `task-implement` run whose CHANGELOG entry is missing) — check the merged commits since the last release tag to be sure nothing is missing.

## Write the new e-footprint version

```shell
python scripts/bump_version.py x.y.z
```

The script writes the version to [pyproject.toml](pyproject.toml) and [version.py](efootprint/version.py), and to every
tracked document saved at the current version: the reference documents of the integration tests and the packaged
modeling examples. The test suite fails on any of them left at another version.

## Refresh the bundled Boavizta cloud-instance snapshot

`BoaviztaCloudServer`'s `provider` / `instance_type` enums are loaded from an on-disk snapshot
(`efootprint/builders/hardware/boavizta_cloud_instances_snapshot.json`), not the live API, so that
importing the library never makes a network call. Refresh it so newly-added providers/instance
types validate:

```shell
python scripts/refresh_boavizta_cloud_snapshot.py
```

Commit the resulting JSON diff.

## Update poetry dependencies

```shell
poetry update
```

## Generate latest requirements files with poetry

if not already done, install the export plugin:
```shell
poetry self add poetry-plugin-export
```

```shell
poetry export -f requirements.txt --without-hashes --all-extras -o requirements.txt 
poetry export -f requirements.txt --without-hashes --only dev -o requirements-dev.txt 
```

## Make sure all tests pass

```shell
export PYTHONPATH="./:$PYTHONPATH"
python -m pytest
```

## Update [README.md](README.md) if needed

## Update canonical example sources if needed and regenerate documentation (required check)

```shell
python -m docs_sources.doc_utils.modeling_examples convert
python -m docs_sources.doc_utils.modeling_examples convert --check
python -m docs_sources.doc_utils.main
```

(Module mode puts the repo root on `sys.path`, so the local `efootprint` is imported even if the venv's editable install points elsewhere.)

`main` executes every tutorial and guide with plots in a fresh Jupyter kernel against live data
(the same execution as `modeling_examples build-docs`) and fails on any cell error. The test suite
only runs the plot-free scripts, so this run is the only check of the plotted, notebook-executed
examples: do not release until it passes.

## Check locally that new doc version is correct (changelog has been updated, tutorial and builders notebooks have been updated, etc.)

```shell
mkdocs serve
```

## Make new version commit, starting with [Vx.y.z]

## Make PR and wait for CI to pass and review

## Merge main with new version commit, and publish package

```shell
poetry publish --build
```

## Release new version of doc

```shell
mkdocs gh-deploy
```

