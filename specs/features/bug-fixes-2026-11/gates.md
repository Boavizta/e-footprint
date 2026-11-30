# bug-fixes-2026-11, the library's piece — gates (for the user, after the run)

## Standing calls

- **Gate sorting**: the one lot, `refuse-zero-duration`, holds no validation, no evidence gate and no post-run
  operation. Its reproduction checks the behavior.
- **The supervisor ran on Opus 5.5**, not on the model `implementer-hard` pins (Fable 5.2).
- **Environment**: this worktree's virtualenv was behind `poetry.lock` and lacked `jupytext`, so the
  example-publication narrative was skipped and `map check` failed on its missing run. The virtualenv, which no
  other checkout uses, was synced with `poetry install --with dev --all-extras`. The check then passed, before
  the lot started.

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
