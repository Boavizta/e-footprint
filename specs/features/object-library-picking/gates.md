# Object library picking — gates (for the user, after the run)

## Standing calls

- One lot, `library-in-its-model` (standard). No validation by eye and no evidence gate: everything the lot
  changes is held by the suite. The guide (`#guide`) is published, so the end-of-run gate adds the published
  documentation's build.
- The interface's plan of the same feature relies on these pieces: it is delivered from
  `e-footprint-interface` once this lands on `dev`.
- The supervisor ran on Opus 5.5 at low effort, not on what `implementer-hard` pins (Fable 5.2, high).

## Checklist

## Post-run operations

1. Deliver the interface's plan of the feature from `e-footprint-interface`, once this is on `dev`. First read the
   note in `plan.md` § `#library-load`: the interface's plan rests on the earlier refusal of a model's file.

## Evidence

## Watch in normal use

## Parked

## Found on the way

- `efootprint/utils/merge_json_systems.py` drops a model's `object_library` key with every key that names no class,
  as its docstring says. Seen by the global review, by reading. No caller in the interface. Untouched.

## Leads for the global review

Lot `library-in-its-model`:
- ~~`efootprint/api_utils/system_to_json.py:275` and `:317`: the local import of `object_library_to_json` moved from
  `workspace_to_json` to `system_to_json`; check no copy of it is left.~~ One copy left, in `system_to_json`.
- `efootprint/api_utils/system_to_json.py:320`: a library list of the wrong length raises zip's own `ValueError`, and
  a tuple is taken as one library; left as is, the plan saying "a list". ~~Settled: left as is.~~
- `CHANGELOG.md`: the Unreleased entry was corrected by the lot (eeb1c861); check it is one consolidated entry and
  true of the final code. ~~Settled: one Added and one Changed entry, true of the final code.~~
- Across repositories: `load_system` then `system_to_json` drops a model's library by design; the interface's save
  path must pass the library again, and its library load must catch `NotALibraryError`
  (`e-footprint-interface/model_builder/adapters/views/views.py:319`,
  `application/use_cases/object_library.py`). For the interface's delivery, not this one. ~~Settled here: a note in
  `plan.md` § `#library-load`; the interface's plan is where it is acted on.~~

## End-of-run gate

- Whole suite: 1783 passed, 1 deselected (a configured deselect), 134 subtests passed.
- Published documentation: `doc_utils.main` then `mkdocs build --strict` passed.

## Spend

```
Measured total: 4.0417; unpriced: 0; unattributed: 0
  gate: 0.0081; 4 requests; claude-haiku-5-5; effort medium
  global-review: 0.8189; 19 requests; claude-opus-5-5; effort high
  implementer: 1.6364; 43 requests; claude-opus-5-5; effort medium
  reviewer: 1.5783 (follow-up 0.5971); 35 requests; claude-opus-5-5; effort high
```
About $4 in USD API-equivalent. A third of the reviewer's cost was its fixes, which include a retitle the lot first missed.
