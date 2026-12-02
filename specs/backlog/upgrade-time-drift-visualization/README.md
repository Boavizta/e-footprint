# Upgrade-time drift visualization

**Status:** parked. Decided 2026-07-02, during the pull-based-computation tasks review.

Show how a library methodology change or an upstream-data update (Boaviztapi, EcoLogits) shifted
a saved model's footprints at upgrade time: notebook output first, an interface view later. The
goal is trust through transparency of how the calculus methodology evolves.

It builds on the shipped serialization contract of pull-based computation. Stored footprints are
trusted caches only on an exact `efootprint_version` match. Any mismatch demotes them to a
retained "as computed by vX" baseline and recomputes on pull, with a hook based on
`system_comparison` that returns the drift. This feature adds the layer a user sees.

The in-memory baseline is scoped to the session and never serialized. If the comparison has to
survive past the upgrade session (an interface notice shown later, for example), persist the
condensed drift summary, a few kB of per-source deltas, and not the old timeseries.

The interface's side of it is the seed
`../e-footprint-interface/specs/features/modeling-upgrade-comparison/README.md`.
