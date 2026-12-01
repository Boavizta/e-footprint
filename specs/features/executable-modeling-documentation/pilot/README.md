# E-commerce pilot for validation

Open [the executed tutorial](tutorial.html) for the complete teaching sequence, numerical
outputs, interactive footprint chart and Sankey, shopping relationships, explainability graph,
and hourly/cumulative web-server footprints. The [executed notebook](tutorial.ipynb)
and [executed Markdown](tutorial.md) contain the same run. Keep `tutorial_files/` beside these files.

The cleared [full notebook](../../../../notebooks/ecommerce.ipynb),
[notebook without plots](../../../../notebooks/ecommerce_without_plots.ipynb),
[output-free reading](../../../../efootprint/modeling_examples/introductory/ecommerce.md), and
[Python without plots](../../../../notebooks/ecommerce_without_plots.py) are generated from the
[canonical source](../../../../efootprint/modeling_examples/introductory/_authoring/ecommerce.py).
The [packaged baseline](../../../../efootprint/modeling_examples/introductory/ecommerce.json)
contains the initial construction only. The executed run also produced a
[single-model export](tutorial_files/ecommerce_outputs/ecommerce.json) and
[reference-first comparison export](tutorial_files/ecommerce_outputs/ecommerce_comparison.json).

## Provenance

Regenerated on 30 November 2026 after restoring the ML and server-to-server guides and refining the shared import selections. This preview uses the e-commerce notebook and resources from the fresh, unmocked documentation execution, rendered as standalone Markdown and HTML; its source cells match both website and standalone presentations. The Boavizta
web API returned the Scaleway `ent1-s` and `ent1-l` reference profiles; the executed
Markdown records both successful GET requests. No fixed test responses supplied these
numerical artifacts. The tests use fixed external responses separately for reproducibility.

On 1 December 2026, the shopping relationship graph was regenerated from this run's
single-model export to show both usage patterns. The notebook and preview prose reflect that graph.

These are illustrative modeling assumptions, not service measurements. Validate the
assumptions, teaching sequence, result interpretation, smaller-page comparison and interface
exports. In the expanded analysis, check conserved totals between Sankey columns, readable
shopping relationships, and the distinction between hourly and cumulative use-phase footprints.
The plot-free reading retains the numerical totals, comparison and exports. The local website build and catalogue now use this canonical source. Publishing the website remains a separate operation.
