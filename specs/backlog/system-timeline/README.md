# SystemTimeline: modeling systems that evolve across time

**Status:** far horizon, no commitment. Incubate through calibration missions before any spec.

**Design record:** [`explorations/system_timeline.html`](../../../explorations/system_timeline.html)
(2026-07).

An append-only ledger of dated, statused change entries over a base system; piecewise evaluation
into a version series; a settlement frontier between observed and forecast usage; what-if
simulation reintroduced as timeline branches, replacing the deleted `simulation_date` in a more
flexible form.

It converges with `System.fork()` (calibration fit loops want the same primitive) and the pull
engine, and composes with
[upgrade-time drift visualization](../upgrade-time-drift-visualization/README.md) for change
attribution.
