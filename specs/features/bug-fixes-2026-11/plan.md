# Plan — bug-fixes-2026-11, the library's piece

The batch is diagnosed in `e-footprint-interface`, which drives it: its working set is that repository's
`specs/features/bug-fixes-2026-11/`. One of its pieces changes the library, and is planned here.

## Bug: A job with a request duration of 0 fails with a bare "division by zero"

A modeler gives a job a request duration of 0. The job is accepted. The system that holds it then fails to build
on a `ZeroDivisionError` naming neither the job nor the input, and the interface's job form shows "division by
zero". Diagnosed in the interface's `diagnostics/zero-request-duration.md`.

## #zero-duration-refused

An input its class lists as strictly positive is refused at 0, at construction and on a live edit, with a message
naming the input. Jobs list their duration input.

Today only a negative is refused: the 0 is accepted, then divides the job's data once its system pulls its capacity
guards. Refused: computing with a 0 duration, which silently drops the job's data from the footprint; a minimum on
the interface's form, a guard on the reader's side. Older files may hold one, on jobs no usage pattern reaches.

Changed: **A video streaming job refuses a 0 video duration too.** The approved plan had jobs list only
`request_duration`. A `VideoStreamingJob` computes its request duration from its `video_duration` input, and the
check reads inputs alone: a 0 there was still accepted, then failed on the same bare division by zero. The class now
adds `video_duration` to the inputs it refuses at 0, and a new test holds the refusal at construction and on a live
edit. → statement "duration input"; code "video_streaming.py"; test "zero video duration"; commit 5ecbfd91

Changed: **Only files saved before this fix can hold a 0, on a job that no usage pattern reaches.** The approved plan
said no file could. Before the fix, the interface saved a 0-duration job in a journey with no usage pattern: the total
does not compute that job, so nothing failed. With the fix, the same creation is refused, linked or not, and nothing
is saved. Loading skips input checks, so an older or hand-edited file keeps its 0. → reason "Older files"; reason "No
saved file"

To confirm: **A 0 already saved on a job that no usage pattern reaches is left as it is.** The file still loads;
linking the job fails with the bare error until its duration is edited. The alternatives: an upgrade handler and a
schema bump, which replace a modeler's input for a rare case; or input checks at load, which refuse the whole file.

## Delivery

- **refuse-zero-duration** (easy) #zero-duration-refused — One piece, its cause known. The agent-guidance feature, on hold, plans changes to the same input checks: the second to land rebases. The interface's builder piece does not wait on this one.
