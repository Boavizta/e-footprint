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

Confirmed: **A 0 already saved on a job that no usage pattern reaches is left as it is.**

## Delivery

- **refuse-zero-duration** (easy) #zero-duration-refused — One piece, its cause known. The agent-guidance feature, on hold, plans changes to the same input checks: the second to land rebases. The interface's builder piece does not wait on this one.
