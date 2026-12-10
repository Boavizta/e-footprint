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

## Evidence

## Watch in normal use

## Parked

## Found on the way

## Leads for the global review

Lot `library-in-its-model`:
- `efootprint/api_utils/system_to_json.py:275` and `:317`: the local import of `object_library_to_json` moved from
  `workspace_to_json` to `system_to_json`; check no copy of it is left.
- `efootprint/api_utils/system_to_json.py:320`: a library list of the wrong length raises zip's own `ValueError`, and
  a tuple is taken as one library; left as is, the plan saying "a list".
- `CHANGELOG.md`: the Unreleased entry was corrected by the lot (eeb1c861); check it is one consolidated entry and
  true of the final code.
- Across repositories: `load_system` then `system_to_json` drops a model's library by design; the interface's save
  path must pass the library again, and its library load must catch `NotALibraryError`
  (`e-footprint-interface/model_builder/adapters/views/views.py:319`,
  `application/use_cases/object_library.py`). For the interface's delivery, not this one.

## End-of-run gate

## Spend
