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

## #focused-guides

Replace the database and server-to-server sketches with explicitly selected prose and code from e-commerce.

Select prerequisite sections in source order, without dependency inference. Explain the same on-premise database and autoscaling web server as the tutorial, replacing the conflicting serverless sketch. Each guide includes its prerequisites and links to the full tutorial for result inspection and delivery; neither invents another model. Keep database-specific explanations and pitfalls in a guide wrapper around the shared example.

Changed: **Refresh the packaged e-commerce reading with its focused source sections.** The approved guide piece did not separately mark the generated introductory/ecommerce.md. Commit that conversion with the source tags and cleared notebook selections so installed reading and prerequisite-complete guides stay consistent. → code "efootprint/modeling_examples/introductory/ecommerce.md"; commit 35286bce

Changed: **Take back the redundant registry place because catalogue already supplied its selections.** The approved #focused-guides place proposed adding explicit prerequisite section selections, but #catalogue committed those tuples first. This piece supplies their source tags and removes the redundant marker; writing the same registry selection again adds nothing. → unbuilt "Select the shared e-commerce imports"; commit f5e9fd36; commit 35286bce

Changed: **Keep database-specific teaching around the shared executable example.** The approved extraction omitted the former guide's explanations and pitfalls. The requested restoration keeps them in a dedicated Markdown wrapper while selecting executable cells from e-commerce; focused setup imports and portable reference links make the guide self-contained without duplicating constructors. → reason "Keep database-specific explanations"; affects #focused-guides:shared-sections; commit 6c8ee4f1

## #web-analysis

Extend e-commerce result inspection with interpreted Sankey attribution, a scoped object relationship graph, and hourly/cumulative server footprints.

These views answer allocation, structure and time questions omitted by the pilot. Keep the overview and calculus graph. Use existing public APIs and regenerate the pilot artifacts. Tag plotting imports, code and dependent prose together; retain complete plot-free modeling and unchanged baseline inputs. Keep direct scenario calls rather than introducing shared visualization helpers.

## #edge-tutorial

Introduce the independent Industrial IoT tutorial and packaged baseline using EdgeDeviceGroup site templates, with fleet/cloud attribution, relationship inspection and hourly/cumulative footprint analysis.

Fifteen sites of fifty sensors retain 750 sensors: one month of starts, six-year device usage, three-year dashboard demand. One deployment represents one site; keep constant recurrent demand explicit. Apply the web lessons with self-contained edge interpretations and optional links. The interface must retire its local starter through a companion plan; picker presentation stays.

Changed: **Commit the generated IoT baseline and readings with its migrated source.** The approved IoT tutorial requires a packaged baseline and complete reading but did not separately mark their output files. Commit introductory/iot_industrial.json and introductory/iot_industrial.md plus cleared notebook conversions with the source, retaining the grouped 15-site, 750-sensor model and its independent explanation. → commit 13a74db1

## #ml-guide

Convert machine learning into a complete executable how-to with editable demand and consistent retraining labels.

Keep training and inference as separate patterns and document the hourly builder's smoothing; do not claim it creates scheduled training bursts.

Keep 12 training runs per year and describe an annual retraining volume spread uniformly across hours, correcting the weekly and monthly labels.

Changed: **Commit the generated ML baseline and readings with its migrated source.** The approved ML migration named its sequential source and baseline equality but did not list the generated package files as separate places. Commit the regenerated machine_learning_workflow.json and its plot-free machine_learning_workflow.md beside that source, plus the cleared notebook conversions, so installed readers and baseline tests consume the same authored model; cadence-label corrections are reflected in the saved input names. → commit 39c1d585

## #streaming-guide

Extract the streaming service-builder lesson into a focused executable scenario.

Retain service installation, derived job resources and an editable demand projection. Explain how smoothed demand limits peak-capacity estimates. Move reusable inspection, comparison, attribution and explainability teaching into e-commerce; move introductory edge teaching into IoT. Multiple chart variants and reset demonstrations need not survive. End after numerical inspection; link to the tutorial for exports.

Changed: **Commit the generated streaming baseline and readings with its migrated source.** The approved streaming extraction registers a packaged scenario without separate places on the generated files. Commit how_to/video_streaming.json and how_to/video_streaming.md plus its cleared notebook conversions with the source, so baseline equality and installed reading work as soon as the scenario is registered. → code "efootprint/modeling_examples/how_to/video_streaming.json"; code "efootprint/modeling_examples/how_to/video_streaming.md"; commit 6e2b3cee

Changed: **Explain the current demand approximation without implementation history.** The approved plan asked the streaming guide to describe its replacement of synthetic arrays. The requested prose cleanup removes that historical comparison and parameter recital, keeping the consequences of smooth demand for peak sizing. Modeling code and inputs remain unchanged. → reason "Explain how smoothed demand"; commit 9b29e1c8

Changed: **Leave export instructions in the tutorial rather than the focused how-to.** The approved streaming place included export. The user requested removing the trailing export calls that displayed the returned JSON, so the guide now ends with numerical results and links to the export lesson. ML follows the same scope; model construction and packaged inputs are unchanged. → reason "End after numerical inspection"; affects #streaming-guide:scenario; commit e200db10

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

## #shared-guidance

Update existing documentation and links to direct readers to the web and edge tutorials and their relevant modeling sections.

Keep methodology conceptual and link to executable result inspection; construction, comparisons and exports live in the tutorials. Reuse existing explanations and reference pages. Retain the short custom-hourly-timeseries capability and interface-editability note within tutorial content. AI-specific guidance remains for agent-guidance; development authoring patterns belong to the generation narrative.

## Coverage during source migration

#baseline-generation starts its equality case with e-commerce, replacing the introductory constructor check. #ml-guide adds ML and removes its constructor check; #edge-tutorial and #streaming-guide add their registrations. Compare every input and relationship, normalizing only generated ids in full runs; also check retained originals.

## E-commerce pilot and catalogue rollout

#generation-narrative passes e-commerce paths directly to #presentation-tools and #baseline-tools for pilot review. New scenarios initially register existing JSON metadata; #catalogue adds source, reading and destination paths after all migrations, including tutorial_edge.md for IoT. #focused-guides follows the catalogue update.

## Analysis lessons across tutorials

#web-analysis owns the general explanations; #edge-tutorial applies them to fleet/cloud attribution, site composition and deployment/lifetime timelines with enough interpretation to stand alone. #ml-guide and #streaming-guide retain focused numerical inspection and link to the broader lessons instead of repeating the visualization sequence.

## Delivery

- **generation-tools** #source-format #presentation-tools #baseline-tools — Build and test selection, conversion and isolated execution using small source fixtures. Existing scenarios, constructor tests and the website stay green; no registry-backed authoring command is exposed yet.
- **web-pilot** #ecommerce-tutorial #baseline-generation #interface-exports #generation-narrative — Generate only e-commerce using explicit paths. Its conversion and equality-test replacement share one commit naming both pieces. User review of its notebook, Markdown and executed documentation blocks later scenario migration.
- **web-analysis** #web-analysis — Add and interpret the three missing web analysis views, extend publication checks and regenerate the pilot artifacts for user validation before migrating other scenarios.
- **remaining-scenarios** #ml-guide #edge-tutorial #edge-exports #streaming-guide #catalogue — After user validation of web-analysis, migrate ML, IoT and streaming; apply IoT lessons and extend baseline equality. Add catalogue paths after readings exist. The interface companion plan gates only the shared-starter handoff.
- **reference-pages** #reference-examples #reference-context — Consolidate class examples after all packaged scenarios exist, then add their context links. Preserve existing class coverage and keep supplementary objects without an origin; each commit maintains the reference generator's callers.
- **publish-documentation** #focused-guides #publication-command #presentations #shared-guidance — Integrate focused guides after catalogue metadata exists, then switch the documentation build and navigation. Retire the old notebook with its replacement test. Run the complete sequence matrix, conversion freshness check and strict documentation build.
