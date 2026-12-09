# Object library — gates (for the user, after the run)

## Standing calls

- **Gate sorting.** No lot holds a check only you can do before it ships: no device, no
  production, no reading the run cannot produce. The three lots ship fully tested.
- **The approval file was found uncommitted** at the start of the run (the delivery's approval, at
  `8175fc53`). It is committed as it stood, in `fb43e9f5`, before the first lot.
- **The rename and the harness.** A parallel session works on the comprehension harness so that
  the rename's commit raises no error of the check. Nothing of the harness is edited by this run;
  a check error that comes from the rename alone is recorded here, not worked around.
  What happened: the `Review: in person` line landed (`a8ba3086`) while the lot was being built,
  so the lot's commit was amended, unpushed, to hold it (`d5fbc801`). The three tests retitled
  under the piece's tag still read as tests the piece gained, in person or not: they are answered
  on the delivery page (`plan.md` § `#workspace-rename`). If the harness should list them in
  person instead, that is the other session's to change.

## Checklist

## Post-run operations

1. **Push `dev`** once the delivery page is answered: `git push origin dev`. Nothing of the run
   is pushed. The interface's `object-library-picking` builds on this checkout's `dev`.
2. **At the next release, choose the version.** `systems_to_json`, published in V27.2.0, is
   removed with no alias, and `load_systems`'s parameter is renamed. V27.2.0 itself renamed
   `json_to_system` in a minor version; whether this one asks a major bump is yours
   (`RELEASE_PROCESS.md`). The run bumps nothing.

## Evidence

## Watch in normal use

## Parked

## Found on the way

- **The interface's `specs/features/start-from-ai-agent/README.md:42,51` names functions the
  library does not have.** It says `systems_to_json` (renamed by this delivery) and
  `json_to_systems`, which was wrong before it: the library's reader is `load_systems`. Read, not
  run, by the reviewer of lot `workspace-rename`. Nothing here changed it: it is the other
  repository's file.

## Leads for the global review

Lot `workspace-rename`:

- `CHANGELOG.md` — the lot opened `## [Unreleased]` with a `### Changed` entry for the rename.
  At the end, one consolidated entry: the later lots' parts merged with it, nothing said twice.
- `efootprint/modeling_examples/introductory/_authoring/{ecommerce,iot_industrial}.py` and
  `efootprint/modeling_examples/how_to/_authoring/reusing_hardware.py` — once the how-to stands,
  the published pages use one word for the file `workspace_to_json` writes. The tutorials now
  say "workspace file, which the interface opens as a comparison" once each.
- `specs/architecture/persistence.html:12` — the `@planned object-library#library-file` comment
  stands just above the sentence the rename edited. The text lot `library` writes there should
  name the workspace file's `object_library` key beside `load_systems`.

## End-of-run gate

## Spend
