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
- **The map's build refuses a story after some test runs.** Twice, after a reviewer ran
  `tests/narratives` together with other test paths in one `pytest` command, the build refused a
  story of `tests/narratives/test_agent_guide.py` ("An agent consults class metadata" marks 2
  cases canonical), a narrative this feature does not touch. `poetry run pytest tests/narratives`
  alone cleared it each time. Nothing was edited for it: it is the harness's, or the stories
  cache shared with the parallel session.
- **Lot 4, `library-narrative`, run alone at your word, with no global review.** The approval
  you gave on the page (base `464d76c3`) was found uncommitted, as the first one was; it is
  committed as it stood in `82edd48f`, with the lot's two `Changed:` paragraphs on top. The
  narrative retold the save/load steps under the ownership rule of that day; it has since declared
  the narratives it rides on, and those steps fold on its page. The supervisor ran
  on Opus 5.5, not on what `implementer-hard` pins (Fable 5.2).

## Checklist

1. **Say where a library sits in a file, before the interface's `object-library-picking` is
   planned and before the next release.** Read `plan.md` § `#workspace-library` (its second
   note) beside `../e-footprint-interface/specs/features/object-library-picking/spec.md`, "The
   library belongs to the model" and `travels-with-the-model`. Delivered here, as approved: one
   library a workspace file, under `object_library` beside `models`, and none in a single-system
   file. The published how-to teaches that shape. Either the interface's spec is amended, or
   `#workspace-library` and the guide's last section are.
   Verdict: **a library sits inside its model's document**, under `object_library`, in a
   single-system file and in each model of a workspace file alike, and nothing sits beside
   `models`. A library given once to `workspace_to_json` is written into every model, so a script
   never duplicates it by hand. `#workspace-library` and the guide's last section are amended
   before the next release, by e-footprint's plan of `object-library-picking`. The interface's
   spec stands.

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
- **`BoaviztaServerFromConfig` is a public server class outside the class registry**
  (`efootprint/builders/hardware/boavizta_server_from_config.py`, absent from
  `efootprint/all_classes_in_order.py`): no document can hold it, in a system file or a library.
  Confirmed by a run of the reviewer of lot `library`: its save loads nothing. It was so before
  the delivery. The lot changed only this: `ObjectLibrary.add` refuses it with a clear error
  (`plan.md` § `#library`). Register it or retire it: yours to say.
- **The published pages print the library's INFO log line with the build's timestamp**
  ("2026-12-09 13:37:57,011 - INFO - 1 changes affected 3 reactive slots…"): on
  `reusing_hardware`, `tutorial`, `tutorial_edge`, `genai_video` and `ai_chatbot`. Seen on the
  built site by the reviewer of lot `guide`. Executing the docs does not silence the efootprint
  logger (`docs_sources/doc_utils/modeling_examples.py`). It was so before the delivery, which
  adds one page that shows it.
- **`pytest tests/narratives` run as one folder can write each story of a file twice** to the
  stories cache, and the render then refuses "marks 2 cases canonical" (the class-metadata and the
  published-examples narratives). Seen by both agents of lot `library-narrative`; running each
  file alone rebuilt a clean cache, and after the end-of-run gate the check was clean. It is the
  harness's story writer or the folder's collection, not this feature's. Nothing was edited for it.
  Cause, found after the run: two pytest runs of one test file at the same time in this checkout
  (the folder alone is clean). The collector merged the other run's stories as its own earlier
  stretch. Fixed in the interface's `collector.py` (`7e2ee1d3`), synced here.

## Leads for the global review

Lot `workspace-rename`:

- ~~`CHANGELOG.md` — the lot opened `## [Unreleased]` with a `### Changed` entry for the rename.
  At the end, one consolidated entry: the later lots' parts merged with it, nothing said twice.~~
  Settled: `54b2f42c`.
- `efootprint/modeling_examples/introductory/_authoring/{ecommerce,iot_industrial}.py` and
  `efootprint/modeling_examples/how_to/_authoring/reusing_hardware.py` — once the how-to stands,
  the published pages use one word for the file `workspace_to_json` writes. The tutorials now
  say "workspace file, which the interface opens as a comparison" once each. Settled: the two
  leftovers of the e-commerce tutorial, `3ed25caf`.
- `specs/architecture/persistence.html:12` — the `@planned object-library#library-file` comment
  stands just above the sentence the rename edited. The text lot `library` writes there should
  name the workspace file's `object_library` key beside `load_systems`. Settled: done by lot
  `library`; "library version" there made "efootprint version", `1f6d4528`.

Lot `library`:

- `CHANGELOG.md` — `## [Unreleased]` now holds an `### Added` entry (the library) and the
  `### Changed` entry of the rename, written lot by lot. One consolidated entry at the end; the
  wording on which servers are accepted was corrected by the lot's fix (`5d16d157`). Settled:
  `54b2f42c`.
- `efootprint/api_utils/system_to_json.py` — `inputs_only_document` is a new export others may
  reuse. It rests on the writer never draining a deferred queue it was handed; the contract is
  now said at `owns_deferred_queue` (`897b87c0`), and held by the edge-device copy test.
  Settled: nothing to do, its only callers are in `object_library.py`.
- `efootprint/abstract_modeling_classes/modeling_object.py`,
  `efootprint/comparison/duplication.py`, `efootprint/api_utils/object_library.py` —
  `ModelingObject.fresh_id` serves the copy and the comparison's re-id (`1021119c`), not
  `ModelingObject.__init__`, whose name-as-id form has no suffix. Is a third spelling left?
  Settled: none; a stale docstring cut, `dc9a9609`.
- `efootprint/api_utils/json_to_system.py:176` — each `add` and `make` crosses the loader, so the
  stories of a test that copies show `event("A system is loaded from its JSON form.")` and the
  loader's steps. Harmless while no narrative crosses the library. Settled: nothing to do,
  `duplicate_system` already nests the same event.
- `efootprint/api_utils/version_upgrade_handlers.py:894`,
  `tests/api_utils_tests/test_object_library.py`, `tests/api_utils_tests/object_library_v27.json`
  — the comment and the upgrade test on the committed version-27 library document are what
  holds, for whoever writes the next handler, that a handler skips a class block a document
  lacks. Settled: they hold; the test's workspace leg now goes through the file's form,
  `841ee8a8`. At the archive the test and its fixture stay.

Lot `guide`:

- `efootprint/modeling_examples/how_to/_authoring/reusing_hardware.py:83` — the guide prints
  `total_footprint.sum().display_quantity`, "543.0 kilogram", as `genai_video` does;
  `smart_building` and `attributing_footprint` show "kg CO₂e". One wording across the guides?
  Settled: nothing done here, three other guides print it the same way; a candidate for
  `specs/backlog/tutorial-checks-before-publication/`, on your word.
- `tests/test_modeling_examples.py:261` — `assert len(guides) == 9`, a bare count every new guide
  bumps, run only under `-m packaging`. Settled: a loop over the guides that have a source of
  their own, `8d16e68c`.
- `efootprint/modeling_examples/how_to/_authoring/reusing_hardware.py:117-137` — the guide does
  not say the interface opens a workspace file that carries a library: right until the
  interface's `object-library-picking` lands. Settled: right as written; today the interface's
  restore reads `models` alone and drops the key in silence (Checklist 1).

## End-of-run gate

Green, run once on `65dac3b8`, after the global review's fixes:

- `MPLBACKEND=Agg poetry run pytest`: 1781 passed, 1 deselected (the packaging test), no failure.
- `MPLBACKEND=Agg poetry run pytest -m packaging tests/test_modeling_examples.py`: 1 passed.
- `modeling_examples convert --check`: clean.
- `docs_sources.doc_utils.main` then `mkdocs build --strict`: both exit 0.
- `pytest tests/narratives`: 20 passed; `render.ts --check`: clean.
- `npx vitest run comprehension_harness`: 359 passed.
- The tree holds nothing a run left behind.

Lot `library-narrative`, run once on `82edd48f`: `MPLBACKEND=Agg poetry run pytest` 1780 passed,
1 deselected, no failure, 47 s; `pytest tests/narratives` 21 passed; `render.ts --check` clean.
No published page changed, so the documentation build was not run.

## Spend

```
Usage snapshot: 296 requests · USD API-equivalent (tokens only) · rates 2026-12-01
Measured total: 16.5990; unpriced: 0; unattributed: 0
Known tokens: input 610; cached 31,970,448; write 910,717; output 234,531
Coverage: 0 source errors; 0 registered intervals missing measurements. Standard mode assumed for 0 requests.
  gate: 0.0085 (follow-up 0.0000); 5 requests; claude-haiku-5-5; effort medium
  global-review: 7.6522 (follow-up 3.3010); 73 requests; claude-fable-5-2; effort high
  implementer: 3.1097 (follow-up 0.0000); 93 requests; claude-haiku-5-5, claude-opus-5-5; effort high, medium
  reviewer: 5.8286 (follow-up 2.1536); 125 requests; claude-opus-5-5; effort high
Unassigned-to-task overhead: 16.5990. No inference about completed-task quality or subscription limits.
```

The sub-agents alone: the supervisor's own requests are not in this summary. The reviews cost
four times the implementation, a third of it in the fixes they then applied.

Lot `library-narrative`: the ledger above barely moves (supervisor 1.12 added). The run's
implementer, reviewer and gate spawns are not attributed in it: they were not labelled for the ledger.
