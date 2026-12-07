# Agent guide modeling recipes

The examples use the same APIs as Python modelers and build on the existing published guides.

## #country-and-job-totals

Use one runnable model in the [attribution how-to](./../../../efootprint/modeling_examples/how_to/_authoring/attributing_footprint.py) to show period footprints by country and by job, then show each job’s contribution to one country.

Use local server and storage defaults and the hosted API pattern from the chatbot guide for offline execution. Fold both phases with `node_totals_and_links_by_phase_in_kg()` using one `UsagePattern` per country and `JobBase` for jobs. Country totals include end-user device emissions. Job-to-country links count paths through a job, including its network traffic.

## #inference-sources

Show period totals and hourly footprints for one country's hosted inference, grouped by physical source and lifecycle phase in the same how-to.

Filter the cached `System.impact_repartition_matrix` rows by `up` and optional `job` IDs. Sum period kg CO₂e by source ID and phase without changing the rows. An **Hourly breakdown** subsection uses `attribution.atoms(system, phase)` for the same selection and sums `atom.value` by source, preserving the hourly series. Resolve source names for display.

## #reuse-assumptions

Teach assumption reuse where the [e-commerce tutorial](./../../../efootprint/modeling_examples/introductory/_authoring/ecommerce.py) builds the database and web tiers. Demonstrate a fresh input and a copy of an existing input.

Each explainable input has an owner. Both servers use the same grid-intensity quantity with fresh wrappers. Copy the database storage lifespan to the web storage as a snapshot. Regenerate the packaged baseline because inputs-only JSON retains the copied lifespan's value and unit while omitting its explanation.

## #reject-reused-assumption

Reject explainable values and input dictionaries owned by another model object instance before applying a live edit. Suggest `.copy()` for scalar quantities and missing inputs.

The preflight follows releases and attachments in batch order. It checks each dictionary and its entries. Direct and list relationships create fresh contextual wrappers around shared targets. Construction uses the same ownership guard.

Comparison models can contain distinct objects with the same stable ID.

## #reopen-exports

Continue the e-commerce tutorial in Python by reopening the single model and the reference-first comparison and reading the loaded models' period footprints.

Read the saved JSON into dictionaries. `load_system()` returns a `System` and `load_systems()` returns the systems in file order. `load_system_document()` serves callers that need the full import result. Add the cells in [the authoring source](./../../../efootprint/modeling_examples/introductory/_authoring/ecommerce.py) and regenerate its notebooks, scripts and readings through the existing conversion command.

## Verification

Run the generated attribution scripts and notebooks for #country-and-job-totals and #inference-sources to confirm the country and job totals and both hosted-inference breakdowns. Use the existing example execution and conversion checks for #reuse-assumptions and #reopen-exports, including the database and server-to-server guides. The website publishes the executed attribution reading and its downloads. The packaged guide reads the generated plot-free Markdown.

The documentation site annotations sit at the source registrations. The example converter includes the Python source's prose in generated readings.

## Delivery

- **ownership-check** #reject-reused-assumption — Review the shared ownership error and the batch check together. The check follows releases and attachments in order for explainable inputs, input dictionaries, and their entries.
- **attribution-guide** (easy) #country-and-job-totals #inference-sources — Build the runnable model first so the source breakdowns can use the same country and inference job.
- **ecommerce-tutorial** (easy) #reuse-assumptions #reopen-exports — The two additions share the tutorial source and its generated outputs. Establish and regenerate the baseline with the assumption examples, then add the cells that reopen the tutorial exports.
