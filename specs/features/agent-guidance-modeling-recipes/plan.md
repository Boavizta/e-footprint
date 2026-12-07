# Agent guide modeling recipes

The examples use the same APIs as Python modelers and build on the existing published guides.

## #country-and-job-totals

Use one runnable model in the [attribution how-to](./../../../efootprint/documentation/attributing_footprint.md) to show period footprints by country and by job, then show each job’s contribution to one country.

Use local server and storage defaults and the hosted API pattern from the chatbot guide for offline execution. Fold both phases with `node_totals_and_links_by_phase_in_kg()` using one `UsagePattern` per country and `JobBase` for jobs. Country totals include end-user device emissions. Job-to-country links count paths through a job, including its network traffic.

Changed: **Put the runnable example and totals in the shared how-to.** The annotations marked the Python registration. The packaged guide and website already read `efootprint/documentation/attributing_footprint.md`, so the recipe goes there and the registration keeps its existing behavior. → affects #country-and-job-totals "Build a runnable two-country model"; affects #country-and-job-totals "Show period totals by usage pattern and job"; commit 56b68727

## #inference-sources

Show period totals and hourly footprints for one country's hosted inference, grouped by physical source and lifecycle phase in the same how-to.

Filter the cached `System.impact_repartition_matrix` rows by `up` and optional `job` IDs. Sum period kg CO₂e by source ID and phase without changing the rows. An **Hourly breakdown** subsection uses `attribution.atoms(system, phase)` for the same selection and sums `atom.value` by source, preserving the hourly series. Resolve source names for display.

Changed: **Put both inference breakdowns beside the model they use.** The annotations marked the Python registration. The examples continue the same model in `efootprint/documentation/attributing_footprint.md`, which the packaged guide and website already share. → affects #inference-sources "hosted inference matrix rows"; affects #inference-sources "Sum live attribution atom values"; commit 460cde21

## #reuse-assumptions

Teach assumption reuse where the [e-commerce tutorial](./../../../efootprint/modeling_examples/introductory/_authoring/ecommerce.py) builds the database and web tiers. Demonstrate a fresh input and a copy of an existing input.

Each explainable input has an owner. Both servers use the same grid-intensity quantity with fresh wrappers. Copy the database storage lifespan to the web storage as a snapshot. Regenerate the packaged baseline because inputs-only JSON retains the copied lifespan's value and unit while omitting its explanation.

Changed: **Teach assumption reuse in the executable tutorial source.** The annotations marked the introductory-example registration. `_authoring/ecommerce.py` supplies the cells for the main tutorial, database guide, and server-to-server guide. The conversion regenerates the notebooks, scripts, and readings for all three. Regenerating the packaged baseline captures the copied lifespan. → affects #reuse-assumptions "Wrap a common grid-intensity quantity"; affects #reuse-assumptions "Pass a copy of the database storage lifespan"; commit ef1eb57d; commit c08d3021

## #reject-reused-assumption

Reject explainable values and input dictionaries owned by another model object instance before applying a live edit. Suggest `.copy()` for scalar quantities and missing inputs.

The preflight follows releases and attachments in batch order. It checks each dictionary and its entries. Direct and list relationships create fresh contextual wrappers around shared targets. Construction uses the same ownership guard.

Comparison models can contain distinct objects with the same stable ID.

Changed: **Check ownership for copied and loaded scalar inputs too.** The approved plan checked `SourceValue`. Copies and loaded scalars use `ExplainableQuantity` and could bypass the preflight, leaving the destination input detached after rejection. A regression test exercises construction and live editing with an owned copy. → test "A copied numeric assumption is rejected safely"; affects #reject-reused-assumption:check-before-apply; affects #reject-reused-assumption:ownership-error; commit acd82211

Changed: **Distinguish owners by instance for numeric inputs.** Comparison models can contain separate objects with the same ID. The previous comparison accepted sharing between them and redirected later edits to the wrong model. The regression test exercises real comparison counterparts. The performance test now creates a fresh scalar for each loaded model. → reason "same stable ID"; test "Comparison counterparts with equal IDs"; affects #reject-reused-assumption:check-at-attachment; commit acd82211

Changed: **Validate missing values and dictionaries before applying a live edit.** The ownership guard still accepted non-scalar values from a separate owner with the same ID. Check before mutation so rejection preserves the destination. The regressions cover a missing input, an owned empty dictionary, and a shallow copy carrying an owned missing value. The dictionary error suggests rebuilding it with fresh entries. Each performance trial receives its own time series. → statement "missing inputs"; reason "Today the live replacement"; reason "fresh contextual wrappers"; test "Equal-ID owners reject missing input reuse"; test "Equal-ID owners reject reuse of an attached empty input dictionary"; test "A fresh input dictionary cannot carry a missing value"; affects #reject-reused-assumption:check-before-apply; affects #reject-reused-assumption:ownership-error; commit 40f9090

## #reopen-exports

Continue the e-commerce tutorial in Python by reopening the single model and the reference-first comparison and reading the loaded models' period footprints.

Read the saved JSON into dictionaries. `load_system()` returns a `System` and `load_systems()` returns the systems in file order. `load_system_document()` serves callers that need the full import result. Add the cells in [the authoring source](./../../../efootprint/modeling_examples/introductory/_authoring/ecommerce.py) and regenerate its notebooks, scripts and readings through the existing conversion command.

Changed: **Publish the reopen cells from the tutorial authoring source.** The annotation marked the registration. The executable cells follow the export cells in `_authoring/ecommerce.py` and reach the packaged reading and notebooks through conversion. The existing export test takes the planned title, keeps its original assertions, and checks the printed footprints in both saved-file modes. → affects #reopen-exports "Extend the authoring source after export"; commit 1dfe6437; commit 08c406a5

## Verification

Run the published attribution snippets for #country-and-job-totals and #inference-sources directly in Python. Use the existing example execution and conversion checks for #reuse-assumptions and #reopen-exports, including the database and server-to-server guides drawn from the tutorial. The documentation build publishes the recipes to the website, and the packaged guide reads the same sources or generated readings.

The documentation site annotations sit at the source registrations. The guide reads topic Markdown verbatim and the example converter includes source comments in generated artifacts.

## Delivery

- **ownership-check** #reject-reused-assumption — Review the shared ownership error and the batch check together. The check follows releases and attachments in order for explainable inputs, input dictionaries, and their entries.
- **attribution-guide** (easy) #country-and-job-totals #inference-sources — Build the runnable model first so the source breakdowns can use the same country and inference job.
- **ecommerce-tutorial** (easy) #reuse-assumptions #reopen-exports — The two additions share the tutorial source and its generated outputs. Establish and regenerate the baseline with the assumption examples, then add the cells that reopen the tutorial exports.
