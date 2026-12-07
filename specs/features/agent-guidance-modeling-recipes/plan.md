# Agent guide modeling recipes

The examples use the same APIs as Python modelers and build on the existing published guides.

## #country-and-job-totals

Use one runnable model in the [attribution how-to](./../../../efootprint/documentation/attributing_footprint.md) to show period footprints by country and by job, then show each job’s contribution to one country.

Use local server and storage defaults and the hosted API pattern from the chatbot guide for offline execution. Fold both phases with `node_totals_and_links_by_phase_in_kg()` using one `UsagePattern` per country and `JobBase` for jobs. Country totals include end-user device emissions. Job-to-country links count paths through a job, including its network traffic.

## #inference-sources

Show period totals and hourly footprints for one country's hosted inference, grouped by physical source and lifecycle phase in the same how-to.

Filter the cached `System.impact_repartition_matrix` rows by `up` and optional `job` IDs. Sum period kg CO₂e by source ID and phase without changing the rows. An **Hourly breakdown** subsection uses `attribution.atoms(system, phase)` for the same selection and sums `atom.value` by source, preserving the hourly series. Resolve source names for display.

## #reopen-exports

Continue the e-commerce tutorial in Python by reopening the single model and the reference-first comparison and reading the loaded models' period footprints.

Read the saved JSON into dictionaries. `load_system()` returns a `System` and `load_systems()` returns the systems in file order. `load_system_document()` serves callers that need the full import result. Add the cells in [the authoring source](./../../../efootprint/modeling_examples/introductory/_authoring/ecommerce.py) and regenerate its notebooks, scripts and readings through the existing conversion command.

## #reuse-assumptions

Demonstrate two ways to give model objects the same underlying assumption value in [Modeling from Python](./../../../efootprint/documentation/modeling_from_python.md).

Each explainable input has an owner. `.copy()` takes the current value and preserves its explanation, with no live tie between the two inputs. A repeated assumption can share the quantity and provenance while each device owns its own `SourceValue`.

## Verification

Run the published snippets for #country-and-job-totals, #inference-sources and #reuse-assumptions directly in Python. Use the existing example execution and conversion checks for #reopen-exports. The documentation build publishes all four pieces to the website and the packaged guide reads the same sources or generated reading.

The site annotations sit at the source registrations. The guide reads topic Markdown verbatim and the example converter includes source comments in generated artifacts.
