# Strictly positive inputs: what is left after zero job durations are refused

**Status:** parked. The library refuses a 0 on the inputs a class lists in `strictly_positive_inputs()`: a job's
`request_duration`, a video streaming job's `video_duration`.

**Origin:** the gates of the archived `bug-fixes-2026-11`:
`git show 9ec57b39:specs/features/bug-fixes-2026-11/gates.md`.

## 1. Update the interface's snapshot

**When:** once the interface's library checkout (`../e-footprint`) has the refusal. The descriptions of both inputs
end with "Must be strictly positive." The interface shows them as tooltips and holds them in one snapshot,
`JobWeb_creation_structure.json` (three lines), so its test fails until the snapshot is updated. No command
regenerates it. In `e-footprint-interface`:

1. Run `poetry run pytest tests/unit_tests/domain/entities/web_core/usage/test_job_web.py`. The failing run keeps
   `tests/unit_tests/domain/entities/class_structures/JobWeb_creation_structure_tmp.json`.
2. Compare the two files: those three descriptions should be the only difference. Any other difference is not this
   change: find its cause first.
3. Move the `_tmp` file over `JobWeb_creation_structure.json`, run the test again and commit the snapshot.

## 2. See the message in the interface

Type 0 as a job's request duration, then as a streaming job's video duration, on a creation and on an edit. Each
should show an error naming the input, and save nothing. Creating a `Job` at 0 was refused by the interface's own
create and save code, run in memory; no browser, edit or streaming job was tried there.

The interface's plan for its bug batch, not written yet, was to point at this library piece under
`## Planned elsewhere`. The piece has shipped and its plan is gone, so a pointer would fail the check: that plan says
instead that it relies on a library that has the refusal.

## 3. Other inputs that divide

Not searched: whether a 0 on an input other than a job's duration also fails on a bare division by zero. Pick this
up when one is reported, or before a wider pass on input errors. An input joins its class's list when a 0 has no
meaning and fails later. One whose 0 computes a sound result does not: EcoLogits jobs compute at 0 output tokens and
at a 0 s video duration.
