# Executable modeling documentation

A scenario is one sequential Jupytext Python source. The baseline is its initial complete
`system`; a starter is the packaged JSON of that model. An experiment duplicates that original
system before changing the duplicate. All experiments run in source order, without cleanup or
independent experiment selection.

## #source-format

Define percent-cell selection for complete tutorials, versions without plots, construction-only generation and the existing focused guides.

Keep the source valid Python. Plot-tagged cells include plotting imports and chart-dependent prose; without-plots also omits notebook setup. Use Jupytext instead of maintaining another parser. Selection accepts only the published views, without dependency inference.

## #presentation-tools

Convert selected cells into cleared notebooks and plot-free, output-free readings, and execute documentation in fresh kernels with isolated output directories.

Keep conversion independent of execution. Preserve explicit notebook displays at their source cells, rewrite local resource URLs, and copy dependencies without appending displays. Execution failures propagate. These functions accept scenario metadata before the website switches to them.

Changed: **Display generated resources explicitly at their source cells.** The approved plan required embedded resources without choosing how file outputs appear. Automatically appending generated files duplicates displayed charts and moves visuals past their explanatory prose. Preserve explicit notebook displays, rewrite their local resource URLs, and copy dependencies without appending additional displays. File-only plotting calls must explicitly display files intended for documentation → reason "Preserve explicit notebook displays"; affects #presentation-tools:execute-docs; commit f58664cf

Changed: **Generate the Markdown reading from the selection without plots.** The approved conversion clause did not specify the Markdown selection. Using the complete notebook includes plotting instructions and setup, contrary to the spec's complete reading requirement. Select without-plots cells for Markdown; retain full notebooks, full Python, and executed documentation for plotting guidance → statement "plot-free, output-free readings"; affects #presentation-tools:convert; commit 0a96ff2e

## #catalogue

Extend the existing example and guide registries with source and reading paths, tutorial destinations and explicit guide sections.

Keep introductory examples and how-to scenarios as their existing owners, with several guides allowed per scenario. Output-free Markdown beside each packaged JSON gives installed consumers complete explanations without Jupytext, execution or notebook outputs. Listing metadata and reading paths remain passive.

## #baseline-tools

Execute the selected construction in a fresh kernel with deterministic object and source ids, then save inputs-only JSON to the explicit destination.

Set both id flags before scenario imports. Tests use a small real model to verify stable serialization and process isolation; catalogue-wide equality belongs to #baseline-generation.

## #baseline-generation

Regenerate packaged inputs-only JSON explicitly from each source's initial construction, isolated from notebook execution and later experiments.

Fresh kernels set name-based object and source ids before scenario imports, preserving reviewable JSON without leaking process globals. The regenerate command targets the catalogue JSON by scenario id and appends saving after construction. Construction-only execution omits plots and notebook setup.

## #ecommerce-tutorial

Turn the existing e-commerce scenario into the main web tutorial, retaining its initial model and teaching a comparison on a duplicate.

Teach infrastructure, jobs, journeys, geographic demand, numerical results, attribution and explainability with explicit assumptions. Keep Boavizta-backed servers and editable volumes. Review this pilot's generated outputs before migrating IoT, ML and streaming.

Changed: **Replace the introductory constructor test in the joint conversion commit.** The approved removal belongs to #baseline-generation; converting its constructor and replacing the test land together, as the delivery requires. The checker also attributes the deletion to #ecommerce-tutorial because both pieces share that commit. The new baseline case compares every input and relationship and preserves the original through complete runs → test "test_introductory_authoring_script_round_trips_to_committed_json"; affects #baseline-generation "The planned baseline equality case below"; commit d8ac3ddc

## #focused-guides

Replace the database and server-to-server sketches with explicitly selected prose and code from e-commerce.

Select imports and required earlier sections in source order, without inferred dependencies. Explain the same on-premise database and autoscaling web server as the tutorial, replacing the conflicting serverless sketch. Each guide includes its prerequisites and links to the full tutorial for result inspection and delivery; neither invents another model.

Changed: **Keep guide section tagging pending in the sequential source.** The approved marker stood inside the constructor removed by the web pilot. Relocate the pending declaration to the module with a new place id; the original constructor place is taken back. Guide selection remains work for publish-documentation → unbuilt "build_system"; affects #focused-guides:shared-sections; affects #focused-guides:sequential-sections; commit d8ac3ddc; commit fdbe94b9

## #edge-tutorial

Introduce `EdgeDeviceGroup` as a sensor-site template in the independent Industrial IoT tutorial and packaged example, with one deployment representing one site.

Fifteen sites of fifty sensors preserve the existing 750-sensor rollout: one month of starts, six-year device usage, three-year dashboard demand. Keep these periods and constant recurrent demand explicit. The interface must consume the library entry and retire its local IoT source, JSON and regeneration entry through a companion plan authored there; picker presentation stays.

## #ml-guide

Convert machine learning into a complete executable how-to with editable demand and consistent retraining labels.

Keep training and inference as separate patterns and document the hourly builder's smoothing; do not claim it creates scheduled training bursts.

Keep 12 training runs per year and describe an annual retraining volume spread uniformly across hours, correcting the weekly and monthly labels.

## #streaming-guide

Extract the streaming service-builder lesson into a focused executable scenario.

Retain service installation, derived job resources and an editable demand projection. Explain replacement of the old synthetic daily and seasonal arrays with the hourly-volume builder's smooth projection. Move reusable inspection, comparison, attribution and explainability teaching into e-commerce; move introductory edge teaching into IoT. Multiple chart variants and reset demonstrations need not survive.

## #interface-exports

Teach single-model and ordered comparison exports independently of Python plotting, using duplicates that preserve corresponding object ids.

E-commerce owns the general export explanation; IoT applies it and links back. Set output_dir near the source's start for reader-chosen destinations, separate from package regeneration. Use system_to_json, reference-first systems_to_json and optional materialize_serialized_state when complete calculated values are wanted; inputs-only import remains valid.

## #edge-exports

Apply the e-commerce export lesson to the IoT source, producing single-model and ordered comparison files independently of plotting.

Keep the shared export explanation in e-commerce and link back from IoT. Land this after #edge-tutorial so its source and duplicates already exist.

## #presentations

Publish the generated tutorials and guides through the documentation build, update navigation and notebook downloads, and retire the old tutorial pipeline.

Commit generated notebooks under notebooks/. Wire executed tutorial and guide pages into the existing documentation build with separate output directories. Update navigation and download links.

Retire the old tutorial notebook and content-specific rewriting with the replacement sequence-execution test; failed documentation execution stops the build.

## #publication-command

Expose conversion, documentation execution and packaged-model regeneration through the explicit authoring command once every registered source supports them.

Use the existing command shell and dispatch to the tested generation functions. Keep command availability together with the website switch, after all scenarios are migrated.

## #reference-examples

Kind: refactoring

Replace the overlapping broad documentation model with packaged scenario objects and small explicit supplements, preserving the existing class-reference coverage.

Load packaged baselines for reference examples; supplement only classes those tasks do not supply. Select one object per concrete class for page generation, preserving metadata as semantic truth. Consolidation is required to remove competing scenario definitions; it does not depend on the suspended agent guide's completeness or metadata-lookup changes.

## #reference-context

Show the selected example object's name and a link to its originating tutorial or how-to on generated object-reference pages when that origin exists.

Builds on #reference-examples. Keep origin as documentation-only metadata paired with selected objects. Resolve link text and destination from catalogue entries, choosing the scenario's canonical tutorial or how-to. Supplementary objects have no origin and display no context block. Class semantics remain in class metadata; neither modeling objects nor saved JSON acquire provenance fields.

## #generation-narrative

Tell how e-commerce becomes the notebook, reading, packaged model and published documentation as a doc-scoped narrative of the recurring generation pattern.

The source and recorded generation steps give authors the example to follow when adding another scenario. Deliberate selection and execution boundaries are explained where they apply. Architecture retains source ownership and the runtime/development boundary, linking to the narrative. No separate contributor instructions are maintained.

Changed: **Retain generated e-commerce reading and JSON for pilot validation.** The approved narrative used explicit paths without naming these generated package files as source places. Save the reading beside the packaged JSON and retain live-regenerated inputs for user review. Regenerated JSON preserves every baseline input and relationship; its ordering changes with traversal. No catalogue rollout or website switch is included → code "ecommerce.json"; code "ecommerce.md"; commit bfe6db23

## #shared-guidance

Update existing documentation and links to direct readers to the web and edge tutorials and their relevant modeling sections.

Keep methodology conceptual and link to executable result inspection; construction, comparisons and exports live in the tutorials. Reuse existing explanations and reference pages. Retain the short custom-hourly-timeseries capability and interface-editability note within tutorial content. AI-specific guidance remains for agent-guidance; development authoring patterns belong to the generation narrative.

## Coverage during source migration

#baseline-generation starts its equality case with e-commerce, replacing the introductory constructor check. #ml-guide adds ML and removes its constructor check; #edge-tutorial and #streaming-guide add their registrations. Compare every input and relationship, normalizing only generated ids in full runs; also check retained originals.

## E-commerce pilot and catalogue rollout

#generation-narrative passes e-commerce paths directly to #presentation-tools and #baseline-tools for pilot review. New scenarios initially register existing JSON metadata; #catalogue adds source, reading and destination paths after all migrations, including tutorial_edge.md for IoT. #focused-guides follows the catalogue update.

## Delivery

- **generation-tools** #source-format #presentation-tools #baseline-tools — Build and test selection, conversion and isolated execution using small source fixtures. Existing scenarios, constructor tests and the website stay green; no registry-backed authoring command is exposed yet.
- **web-pilot** #ecommerce-tutorial #baseline-generation #interface-exports #generation-narrative — Generate only e-commerce using explicit paths. Its conversion and equality-test replacement share one commit naming both pieces. User review of its notebook, Markdown and executed documentation blocks later scenario migration.
- **remaining-scenarios** #ml-guide #edge-tutorial #edge-exports #streaming-guide #catalogue — After pilot approval, migrate ML, IoT and streaming, extending baseline equality per scenario. Add catalogue-wide paths after their baselines and Markdown exist. The interface companion plan gates the shared-starter handoff, not independent library delivery.
- **reference-pages** #reference-examples #reference-context — Consolidate class examples after all packaged scenarios exist, then add their context links. Preserve existing class coverage and keep supplementary objects without an origin; each commit maintains the reference generator's callers.
- **publish-documentation** #focused-guides #publication-command #presentations #shared-guidance — Integrate focused guides after catalogue metadata exists, then switch the documentation build and navigation. Retire the old notebook with its replacement test. Run the complete sequence matrix, conversion freshness check and strict documentation build.
