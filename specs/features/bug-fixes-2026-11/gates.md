# bug-fixes-2026-11, the library's piece — gates (for the user, after the run)

## Standing calls

- **Gate sorting**: the one lot, `refuse-zero-duration`, holds no validation, no evidence gate and no post-run
  operation. Its reproduction checks the behavior.
- **The supervisor ran on Opus 5.5**, not on the model `implementer-hard` pins (Fable 5.2).
- **Environment**: this worktree's virtualenv was behind `poetry.lock` and lacked `jupytext`, so the
  example-publication narrative was skipped and `map check` failed on its missing run. The virtualenv, which no
  other checkout uses, was synced with `poetry install --with dev --all-extras`. The check then passed, before
  the lot started.

## Post-run operations

1. **Update the interface's snapshot once its library checkout (`../e-footprint`) has these commits.** The
   descriptions of `request_duration` and `video_duration` now end with "Must be strictly positive." The interface
   shows them as tooltips and holds them in one snapshot, `JobWeb_creation_structure.json` (three lines), so its
   test fails until the snapshot is updated. No command regenerates it. In `e-footprint-interface`:
   - Run `poetry run pytest tests/unit_tests/domain/entities/web_core/usage/test_job_web.py`. The failing run keeps
     `tests/unit_tests/domain/entities/class_structures/JobWeb_creation_structure_tmp.json`.
   - Compare the two files: those three descriptions should be the only difference.
   - Move the `_tmp` file over `JobWeb_creation_structure.json`, run the test again and commit the snapshot.

## Watch in normal use

- **The interface reads its own library checkout.** It depends on `../e-footprint`, which lacked these commits when
  the lot was reviewed. Once that checkout has them, a 0 typed as a job's request duration, or as a streaming job's
  video duration, should show an error naming the input. No interface test was run here.

## Leads for the global review

- **refuse-zero-duration**
  - Added: one public classmethod hook, `ModelingObject.strictly_positive_inputs`, overridden by `JobBase` and
    `VideoStreamingJob`. No shared test helper.
  - The check reads constructor inputs alone: a class that computes a listed value must list the input behind it.
  - Not searched: divisions by zero from inputs other than job durations.
  - The new streaming test was seen failing at construction only. Without the override, the live edit was run
    outside pytest and accepted a 0.
  - Docs: `specs/architecture/layers-and-modeling.html` mentions sign validation and names neither sign hook. A line
    on the new hook is optional at archive.
  - Overlap: agent-guidance, on hold, plans changes beside the same input checks (`_check_input_value_type` and a
    constructor preflight). A rebase of nearby lines is expected, with no conflict in behavior.

## End-of-run gate

Run on a66a6f69. No code changed after it.

- **Whole suite**: green, `1861 passed, 25 skipped, 134 subtests passed in 93.36s`. The skips: 17 planned tests of
  agent-guidance, 7 performance tests whose big-system fixture is not generated locally, 1 collector test for
  projects that run their tests in parallel. None is due to a missing dependency.
- **`render.ts --check` and `map check bug-fixes-2026-11`**: exit 0.
- **`mkdocs build --strict`**: red at first, with three `nav` pages not found. This worktree's
  `docs_sources/generated_mkdocs_sourcefiles/`, which git ignores, dated from July. It was regenerated with
  `poetry run python -m docs_sources.doc_utils.main`, and the strict build then exits 0. Both new descriptions are
  in the generated pages. No tracked file changed.
- **Not run**: the interface's tests.

## Spend

```
Usage snapshot: 160 requests · USD API-equivalent (tokens only) · rates 2026-09-30
Measured total: 7.2973; unpriced: 0; unattributed: 0
Known tokens: input 346; cached 13,829,530; write 564,674; output 112,739
Coverage: 0 source errors; 0 registered intervals missing measurements. Standard mode assumed for 0 requests.
  gate: 0.0385 (follow-up 0.0000); 48 requests; claude-haiku-5-5; effort medium
  global-review: 3.5615 (follow-up 0.6277); 37 requests; claude-fable-5-2; effort high
  implementer: 0.0394 (follow-up 0.0000); 25 requests; claude-haiku-5-5; effort high
  main: 1.2362 (follow-up 0.0000); 20 requests; claude-opus-5-5; effort high
  reviewer: 1.8137 (follow-up 0.5625); 20 requests; claude-opus-5-5; effort high
  supervisor: 0.6081 (follow-up 0.0000); 10 requests; claude-opus-5-5; effort high
Unassigned-to-task overhead: 7.2973. No inference about completed-task quality or subscription limits.
```

The two reviews are about three quarters of the total. The snapshot was taken before the closing commit.
