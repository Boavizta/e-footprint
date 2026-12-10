# Change Log
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](http://keepachangelog.com/)
and this project adheres to [Semantic Versioning](http://semver.org/)

## [27.4.0] - 2026-12-10

### Added

- `efootprint.api_utils.object_library.ObjectLibrary` keeps reference servers and edge devices, of every class a saved model can hold, as entries by name, apart from any model. `add` stores a copy of an object with its parts (a server with its storage, an edge device with its components), even of one in use in a model, and refuses a name an entry already has; `make` gives a new copy, ready to be used in a model; each value keeps its source, confidence and comment. `entries` lists each entry's name with its class name, in name order. `object_library_to_json` saves a library to a file of its own, and `load_object_library` loads it back, upgrading a library saved by an earlier version; a library file loaded and saved back by the same version is unchanged. `efootprint.api_utils.system_to_json.system_to_json` takes a new optional `object_library`, written into the model's file under the `object_library` key: loading the model leaves the library out of it, and `load_object_library` gives the library a model's file carries. `load_object_library` refuses a model's file that carries no library, and a workspace file, with `efootprint.api_utils.object_library.NotALibraryError`, a `ValueError`, so a caller tells them apart from a damaged file. The error raised when an object of one system is given to another now also points at `ObjectLibrary`. A new how-to guide, "How to reuse hardware across models", shows these steps, also as a downloadable Python script and notebook.

### Changed

- `efootprint.api_utils.system_to_json.systems_to_json` is renamed `workspace_to_json`: it saves several systems to one workspace file, in the order given, the first being the reference. It takes a new optional `object_library`: one library, written into every model's document, or a list holding a library or `None` for each system, in the systems' order. `efootprint.api_utils.json_to_system.load_systems` keeps its name and gives the systems alone, from the file's `models` key as before; its parameter is renamed `workspace_dict`, and `load_object_library(workspace_dict["models"][i])` gives the library of the model at index `i`.

## [V27.3.0] - 2026-12-07

### Added

- Packaged the AI chatbot and GenAI marketing video examples with model files and how-to guides for hosted language models and generative video. The EcoLogits API references use these examples, and downloaded guides link to the public documentation.
- Added a smart-building example and guide for modeling a gateway assembled from components, sealed appliances, and staged fleet deployment. Class reference pages now use examples from the packaged scenario catalogue.
- Added `python -m efootprint.agent_guide` to read the modeling guide, look up classes and topics, and find packaged examples from a core installation. The website publishes the same guide and shares its reference content. Quantity-input errors now explain how to supply a unit-bearing value. The error for reusing objects across systems points to `duplicate_system`. Removed timing output when importing the Boavizta cloud builder.
- Added country, job, and hosted-inference attribution recipes with period totals and hourly breakdowns, available as a downloadable Python script and notebook. The e-commerce tutorial shows how to reuse assumptions and reopen saved models and comparisons. Reusing an explainable input or input dictionary across model object instances now fails before a live edit changes either model, even when the objects have the same ID. The error names both inputs and suggests `.copy()` for scalar quantities and missing values.

## [V27.2.0] - 2026-12-01

### Added
- `efootprint.api_utils.system_to_json.systems_to_json(systems, output_filepath=None)` saves several systems to one comparison file, in the order given, the first being the reference. Two systems sharing a System id are refused: make the variant with `duplicate_system(reference)`, which gives the copy its own System id.
- `efootprint.api_utils.json_to_system.load_systems(comparison_dict)` loads the systems of a comparison file back, in the file's order, each as its own `load_system_document` load gives it.

### Changed
- Packaged modeling examples now have sequential executable sources and complete plot-free readings: e-commerce retains its inputs and adds allocation, relationship and timeline lessons; Industrial IoT models 15 sites of 50 sensors with fleet analysis and comparison exports; machine learning makes twelve annual training runs explicit; streaming demonstrates service-derived job resources with editable demand. Passive catalogue metadata exposes their source and reading paths.
- Renamed `json_to_system` to `load_system_document`: it returns every reconstructed object, including disconnected objects, plus the upgraded document. `load_system` returns only its System.

### Fixed
- A 0 for a job's `request_duration` or a video streaming job's `video_duration` is refused at construction and on a live edit, with an error naming the input, instead of failing later with a bare division by zero.

## [V27.1.0] - 2026-11-23

### Changed
- `pip install efootprint` now installs the core only (modeling, computation, JSON import / export). Plots, Sankey figures and object / calculation graphs need `pip install "efootprint[viz]"` (matplotlib, plotly, pyvis); the offline fallback of the Boavizta server builders needs `pip install "efootprint[boaviztapi]"`; `efootprint[all]` installs both. A missing optional package raises an error naming the group to install.
- Without the `boaviztapi` group, Boavizta server builders rely on the https://api.boavizta.org web API and fail with an explicit error when it is unreachable.
- The number of occurrences running in parallel is computed with a sliding-window sum instead of an FFT convolution: hours without any running occurrence are now exactly zero instead of carrying float noise, and scipy is no longer needed.
- numpy is declared as a direct dependency; pandas is no longer a dependency.
- New internal module `efootprint.narrate`: step markers the update transaction calls, read by the development tooling during this repository's own test runs. They do nothing anywhere else and import the standard library alone; no behaviour changes.

### Fixed
- `System.plot_footprints_by_category_and_object` draws every bar in the unit of the chart axis: bars and percentages were wrong whenever objects had footprints of different magnitudes (kg next to t).
- `System.plot_footprints_by_category_and_object` no longer fails on a system that has servers but no devices, or devices but no servers.

## [V27.0.2]

### Fixed
- Server calls of a RecurrentServerNeed scale with the total number of units of its edge device, grouped or not.

### Changed
- `RecurrentServerNeed.unitary_hourly_volume_per_usage_pattern` is renamed `hourly_volume_per_usage_pattern` and holds the volume of every deployed unit (device units per deployment × deployments in service); jobs multiply it only by their weight.

## [V27.0.1] - 2026-11-04

### Fixed
- Keep contextual containers limited to attached relationships, restore original wrappers after rejected updates.

### Changed
- Expose derived internal-parent metadata for objects that are created by their parents, like ExternalAPIServer.

## [V27.0.0] - 2026-10-21

### Changed
- JSON schema version 27: saved values no longer store `direct_ancestors_with_id`. Version-26 files still load.
- Upgraded BoaviztAPI to 2.5.0 and refreshed the cloud instances snapshot.

### Removed
- Unused `ComputationPurpose`, `computation_slots_for_purpose` and the `purposes` parameter of `computed_attribute` and `computed_dict`.

### Fixed
- Explanations of a reloaded model are complete: formulas, ancestors and children are listed, including values that were not saved.
- Dependency links no longer go stale after an edit, a failed computation or a deletion.
- Repeating a rejected invalid edit is rejected again instead of accepted.
- `system_to_json` output no longer depends on what was displayed or computed before saving.
- After a reload, editing a job's data transferred or a step's user time spent now correctly updates impact repartition and edge device breakdowns.

## [V26.0.1] - 2026-10-15

### Changed
- Upgraded EcoLogits to version 11.3.

## [V26.0.0] - 2026-10-14

### Added

- Conditional declarations now provide shared affected-input and allowed-choice queries across direct relationships, including standalone and loaded objects.

### Changed

- Version 26.0.0 upgrades incompatible version-25 EcoLogits video-job resolutions on import, recording the automatic replacement source and prior input history while leaving compatible values unchanged.
- Optional fixed instance counts now declare their expected unit and validate compatible, nonnegative values while still allowing an unset count.
- Ready-made modeling templates are now Examples: use `efootprint.modeling_examples`, `get_example`, and `load_example_system`; scenario IDs, data, and guide associations are preserved.

### Fixed
- Conditional value and relationship edits validate the complete batch and roll back incompatible changes while accepting complete correction batches.
- Failed object construction releases attached relationships and computed dependencies, so later edits do not encounter abandoned objects.
- Conditional validation retains every dependent sharing a controller.
- Input validation and transaction updates distinguish authored state from numerical equality: empty/zero transitions and timeseries builder settings are applied and validated even when numerical values compare equal.
- System-comparison input diffs now use readable display units and rounding for scalar quantities.

## [V25.0.0]

### Changed
- Lifecycle terminology is now `manufacturing` and `use`: code, serialized fields, labels, comparison data, and documentation use names such as `use_footprint` and `manufacturing_footprint`.
- Harmonized carbon-equivalent notation to CO2-eq.
- Preserve integer digits in display rounding.
- Added units up to Tera in display rounding unit list, for mass, energy and power. In particular, kt, Mt, Gt and Tt have been introduced.

## [V24.0.0]

### Added
- `UsagePattern.usage_journeys` links one traffic pattern to one or more journeys with strictly positive, fractional “Journeys per pattern occurrence” weights. Each weight scales journey concurrency, device occupancy, downstream jobs, network/storage/server demand, footprints, and attribution while preserving every actual journey path.
- `EdgeUsagePattern.edge_usage_journeys` combines several edge usage journeys on one physical deployment. Deployment lifetime now belongs to the pattern; distinct journey needs aggregate on shared hardware while the chassis, components, and fixed footprint are counted once.
- A library-native `performance/memory` laboratory profiles multi-journey and shared-child models without Django, with deterministic checks proving web caches grow with actual journey paths and edge caches with distinct pattern/need pairs rather than Cartesian combinations.

### Changed
- The introductory e-commerce template now has equal-volume shopper patterns in France and the US, making country electricity-intensity differences visible in impact breakdowns.
- Traversal, comparison, explainability, and impact attribution retain journey identity when lower-level steps, functions, jobs, or needs are shared. Membership and weight changes remain visible, and attribution and Sankey totals stay conservative.

### Fixed
- The legacy V23 migration smoke test skips when its local, gitignored big-system fixture is absent or has been regenerated at a newer schema version.
- Web journey relationships reject non-finite weights, and aggregate edge results no longer depend on edge-usage-journey order.
- V24 migration marks renamed web occurrence and edge deployment-start series with the correct `occurrence` unit, keeping migrated models valid through round trips and interface validation.

## [V23.1.0]

### Added
- `ExplainableRecurrentQuantitiesFromWeeklyPattern` builds a canonical 168-hour recurrent timeseries from named weekday profiles, baselines, and validated hourly ranges. It preserves every authored profile—including unused ones—plus source metadata through duplication and JSON round trips, and exposes readable inputs for model comparison.

### Changed
- `ModelingUpdate` now checks replacements against resolved constructor type annotations while preserving atomic and container invariants, so compatible recurrent-quantity strategies such as constants and weekly patterns can be switched safely.

### Fixed
- Constant and weekly recurrent quantities now preserve their exact authored values through duplication and JSON round trips, avoiding spurious differences after reopening a model.
- `System.total_footprint` now preserves full hourly precision, so its period sum exactly matches the combined manufacturing and energy category footprints.

## [V23.0.0] - 2026-08-31

### Fixed
- System-comparison decomposition plots now use readable units, label each bar, and show the net total.
- Edge devices without components no longer share reactive values during legacy model imports.
- Tutorial generation now captures and embeds Matplotlib plots reliably.

### Changed
- Computation is now pull-based: computed attributes calculate on first read, cache their value, and invalidate only affected dependencies after an input or relationship changes. Updates still validate guards eagerly, while outputs remain lazy unless requested through `eager_outputs`.
- Sankey generation and attributed-footprint calculations use about one-third as much additional peak memory in large-system benchmarks.
- Serialization uses one minimal schema-v23 format containing inputs, selected cached outputs, provenance, and the calculation graph. For the same standard large-system fixture, the complete cached export fell from 202.8 MB with the previous format to 12.8 MB with schema v23 (15.8× smaller). In an edge-heavy smart-building scenario, the previous format reached 256 MB while adding the third usage pattern, whereas schema v23 represents 10 usage patterns in 52 MB. Saving remains computation-free.
- Together, the JSON and memory gains make models around 5× larger practical on the same computing resources for comparable workloads; exact capacity still depends on model topology and the requested calculations.
- Cached values are trusted only when the saved and running e-footprint versions match exactly. Older files migrate to inputs-only and recompute lazily; `System.has_version_baseline` and `compare_to_version_baseline()` expose calculation drift after upgrades.
- Attribution uses the reactive cache and a period-summed `System.impact_repartition_matrix`. Sankey generation now reuses this matrix, reducing repeated hourly work and improving rendering performance.
- Computed attributes are read-only. Framework code and deserialization must use descriptor cache APIs instead of direct assignment.
- Reverse relationships and relationship-container mutations now precisely invalidate dependent values and roll back automatically when validation fails.
- Serialized `Sources` now contains only referenced sources; computed provenance is restored when values recompute.
- The architecture documentation is now a task-oriented HTML hub under `specs/architecture/`.

### Added
- `@computed_attribute`, `@computed_dict`, and `@computed_structure`, including opt-in serialization and computation-purpose tags.
- `observe_computations(callback)` for monitoring successful cache-miss computations.
- `materialize_serialized_state(modeling_objects)` for explicitly computing a complete export snapshot.
- Performance, parity, migration, and randomized-mutation regression gates for the reactive engine and persistence format.

### Removed
- Simulation machinery, including `ModelingUpdate.simulation_date`; use `System.compare_to` for what-if analysis.
- Previous/initial footprint capture and `System.plot_emission_diffs`; use duplicated systems and `SystemComparison` instead.
- Legacy eager-computation machinery and cache-flush APIs.

### Breaking API changes
- `system_to_json(save_calculated_attributes=...)` becomes `system_to_json(save_computed_state=...)`.
- `ExplainableObject.to_json(save_calculated_attributes)` becomes `to_json(with_formula)`.
- `json_to_system(..., launch_system_computations=...)` and `from_json_dict(..., is_loaded_from_system_with_calculated_attributes=...)` are removed.

## [V22.3.1]

### Fixed
- `mod_obj_attributes` now walks structural dict keys (`UsageJourney.uj_steps`, `UsageJourneyStep.jobs`), not just direct and list references. It had missed them since dict relationships landed in V22, so `build_object_relationships_graph` lost every edge below the usage journey, and consumers cascading deletion through it left a deleted step's jobs behind as orphans. Calculated dicts keyed by modeling objects stay out — they are results, not references.

## [V22.3.0]

### Added
- Documentation: new "How to model serverless workloads" and "How to attribute a footprint" how-to guides. The serverless guide models a function/per-invocation workload as a `server_type=serverless` server plus a plain `Job` with explicit CPU. The attribution guide shows reading a footprint per tenant (one `UsagePattern` per tenant, all tiers attributed automatically via `footprint_per_node`) and per provider (group `BoaviztaCloudServer`s by their `provider` attribute and sum `attributed_footprint`, cloud infrastructure tiers only). The database how-to now shows the managed/serverless database option.
- Declared the Python support policy (rolling window, floor `>=3.12`, no upper cap, currently 3.12 + 3.13) in the README and `specs/tech_stack.md`, and migrated `pyproject.toml` to the PEP 621 `[project]` layout so `requires-python` and curated `classifiers` reflect exactly the tested version set instead of poetry-core's auto-generated (and untested) ones.
- `.github/workflows/ci.yml`: run the test suite on every push/PR across a Python 3.12 + 3.13 matrix, with the Poetry venv cached, so "supported" means "tested." Supersedes the roadmap's single-version CI plan.
- `Dockerfile`: a minimal `python:3.12-slim` image that installs `efootprint` from PyPI, for running a model with no local Python setup. Documented in the README's new "Run with Docker" section (build locally; not published to a registry yet — see `CLAUDE.md` for the revisit note).

### Changed
- `BoaviztaCloudServer` no longer makes live HTTP calls at import time. Its `provider` and `instance_type` enums were previously populated by N+1 calls to the Boavizta API when the class was defined, so any real use of the library (any module importing `all_classes_in_order`) hit the network at import — slow, flaky, and impossible offline. They're now loaded from a bundled snapshot (`efootprint/builders/hardware/boavizta_cloud_instances_snapshot.json`), refreshed via `scripts/refresh_boavizta_cloud_snapshot.py` (see `RELEASE_PROCESS.md`). The per-instance impact call remains a lazy, on-demand live call.

## [V22.2.1] - 2026-06-23

### Fixed
- model-comparison: don't duplicate only-in-one-model objects as parent membership rows. A relationship member (list element or dict key) present in only one model was reported twice in the input diff: once as an "only in A / only in B" object and again as a present/absent membership row on its matched parent. Emit the membership row only when the member is paired across both models (a genuine re-link); a member living in only one model is left to its only-in row.

## [V22.2.0] — 2026-06-17

### Added
- EcoLogits video-generation integration: new
  `EcoLogitsVideoGenExternalAPIServer`, `EcoLogitsVideoGenExternalAPI`, and
  `EcoLogitsVideoGenExternalAPIJob` classes under
  `efootprint/builders/external_apis/ecologits/ecologits_video_external_api.py`.
  Mirrors the EcoLogits LLM trio for AI video generation (Sora, Veo, Kling,
  Seedance, Runway…). Per-call GWP, energy, and embodied GWP are computed by
  calling the EcoLogits `compute_video_impacts_dag` once per relevant input
  change and extracting typed e-footprint quantities.
- Anti-drift guard test pinning EcoLogits' `duration_to_frames(d) == int(d * 24 + 1)`
  formula. Meant to fail loudly on upstream re-fits.
- Added time/duration unit family to display module: [ms, s, minute, hour, day, year] to UNIT_FAMILIES so durations normalize to the most readable unit (43800 h -> 5 yr, 90 min -> 1.5 h).
- Added SystemComparison class, that powers new method System.compare_to and provides analysis of Deltas between 2 systems.

### Changed
- `ModelingObject.check_belonging_to_authorized_values` now supports dotted
  `depends_on` paths (e.g. `"external_api.model_name"`) so a `conditional_list_values`
  entry can express a cross-object cascade.
- `ExplainableObject.to_json` / `from_json_dict` now round-trip boolean values,
  not just strings — needed for the new boolean `SourceObject` (`with_audio`).

## [V22.1.0]

### Added
- **`efootprint.comparison` capability.** `system_a.compare_to(system_b)` returns a `SystemComparison` computing the headline footprint totals and their delta (absolute + relative), the per-(category, phase) decomposition (read from each system's `total_energy_/manufacturing_footprint_sum_over_period` dicts — category SSOT is `OBJECT_CATEGORIES`, so the bars sum to the headline delta by construction), the two systems' footprint time-series aligned on a shared calendar axis with cumulative sums (carrying both the combined totals and the per-phase usage/manufacturing split, so a consumer can bucket each period exactly rather than with a single full-period ratio), and the input diff (objects paired by id first, then by (name, type), emitting changed-attribute rows and "only in A / only in B"). The input diff covers both scalar inputs and the `ExplainableObjectDict` relationship counts (`UsageJourney.uj_steps`, `UsageJourneyStep.jobs`, `RecurrentServerNeed.jobs`, `EdgeDeviceGroup.sub_group_counts` / `edge_device_counts`): each differing key emits a changed row labelled by the dict's `weight_labels` plus the key's name (e.g. "Times per journey (step name)") with the dimensionless counts as the two values, and a key present in only one model surfaces as a count-from-absent row — so a difference consisting only of a changed step/job/device weight is detected. Dict keys are paired id-first then by (name, type), matching the object-level pairing. Ships simple matplotlib notebook plots (`plot_emissions_over_time`, `plot_cumulative_emissions`, `plot_decomposition`). No new modeling logic, no attribution claims — every number is read from already-computed totals.
- **Duplication helpers** (`efootprint.comparison.duplication`): `duplicate_system(system)` round-trips a system through JSON to mint a fresh System id while preserving every object id (so the comparison diff can pair by identity); `assign_fresh_system_id(system)` re-ids only the System object.

## [V22.0.1]

### Fixed
- Reordering the keys of an `ExplainableObjectDict` (e.g. `UsageJourney.uj_steps`) is no longer silently dropped. `ModelingUpdate` skips updates whose new value equals the old one, but `dict` equality ignores key order, so a pure reorder (same keys, same weights) looked like a no-op and the new order was never applied. The skip check now also compares key order for dict values.

## [V22.0.0]

### Changed
- **Step and job multipliers**: `UsageJourney.uj_steps`, `UsageJourneyStep.jobs` and `RecurrentServerNeed.jobs` become weighted `ExplainableObjectDict`s (same attribute names). The weight is how many times the related object occurs per parent occurrence ("Times per journey" / "Times per step" / "Times per occurrence"): journey duration is the weighted sum of step times, step occupancy windows span weight × `user_time_spent`, and job occurrences compose step weight × job multiplier (web side) and need occurrence × job multiplier (edge side). Constructors keep accepting list sugar (each entry weighs 1, duplicates accumulating) and plain-number dict values (`{job: 3}`), which replaces the duplicate-entry idiom. Pre-feature JSONs upgrade automatically (`upgrade_version_21_to_22`: id-lists → weight dicts, duplicates accumulating into their count); JSON format major version bumps to 22. With all weights at 1, computed results are identical to pre-change behaviour. Known timing deviation: a pre-feature model that listed the same *step* several times in `uj_steps` upgrades to a single weighted entry at the step's first position, so its jobs all fire at that position's delay — journey duration and occupancy totals are unchanged but the hourly distribution of downstream loads can shift; the upgrade logs a warning when this collapse happens.
- `ModelingObject.self_delete` now also unlinks `ExplainableObjectDict` attributes, so a deleted object releases the backward links its dict keys held (e.g. a deleted step's jobs).

### Fixed
- Simulations (`ModelingUpdate` with a `simulation_date`) no longer corrupt the linking of values carried by a directly-changed dict: such values are excluded from the ancestors-replaced-by-copies mechanism, since the dict swap itself manages them.

### Added
- `ModelingObject.weight_labels` class metadata: the static label of each weighted dict relationship attribute ("Times per journey" / "Times per step" / "Times per occurrence" / "Count in group"), declared on `UsageJourney`, `UsageJourneyStep`, `RecurrentServerNeed` and `EdgeDeviceGroup` and used by their constructors. Single source of truth for external consumers (e.g. the web interface) that build weight entries themselves.
- `to_weighted_explainable_object_dict` normalizer in `explainable_object_dict.py`: turns constructor sugar (a list of keys with duplicates accumulating, or a dict with plain-number values) into a `WeightedExplainableObjectDict` of dimensionless, non-negative `SourceValue` weights — a small `ExplainableObjectDict` subclass that enforces the weight invariant on every `__setitem__`, so mutations are validated like construction. The subclass survives JSON round-trips (dict attributes are rebuilt with the class declared by their `__init__` annotation) and `ModelingUpdate` replacements. `EdgeDeviceGroup` adopts it, so `EdgeDeviceGroup(name, sub_group_counts=[g1], edge_device_counts={d1: 3})` now works, with the count invariant enforced solely on set (no eager validator). `ExplainableObjectDict.__setitem__` stays strict; no serialized output changes.

## [V21.1.6]

Attribution-logic revamp: footprint attribution is rebuilt on an atom model. Every impact source decomposes its footprint into atoms — elementary `(consumer, usage pattern)` value slices that sum exactly to the source's footprint — and a single fold over those atoms (`efootprint/core/attribution/`) replaces the legacy chain of per-object repartition weights.

### Added
- The attribution core: `Atom` value object with derived chains, the `node_totals_and_links` fold, `attribution.footprint_per_node` and its per-source variant, `attribution.attributed_footprint(obj, phase)` (skip = hide a level with totals conserved; exclude = filter the source's atoms, totals shrink by exactly its footprint, no rescale).
- Atom builders on every impact source: Device, ServerBase (binding-resource demand, per-tier provisioned shares on on-premise, idle/load energy split exposed as `idle_use_footprint` / `load_use_footprint`), external-API servers (per-request footprints), Storage (retention stream by cumulative held volume + baseline stream by flat occurrence shares), Network, and EdgeDevice (per-component demand shares, equal chassis split, idle-floor energy split).
- MRO-based auto-flush of every `cached_property` (`render_cache`, system-wide sweep after every `ModelingUpdate`), replacing the manual flush registry.

### Changed
- `ImpactRepartitionSankey` rewritten as a column-walk over the attribution fold; constructor surface and presentation semantics (phase columns, breakdown decorations, small-node aggregation, skip/exclude options) are unchanged. System-level totals are identical on all fixture models; per-node values change only where the revamp deliberately fixes attribution: dual-side jobs now split their server impact between web steps and edge recurrent server needs by occurrence shares, edge component needs re-split by the equal-share idle floor and held-volume EdgeStorage demand, plus small server-side shifts from the binding-resource / provisioned-share weights.
- Performance: cold big-system attribution fold drops ~1.26 s → ~0.35 s (plain-float accumulation, period-total scalars instead of hourly arrays in the Sankey fold, ancestor-dedup fix in `ExplainableObject.__init__`, memoized JobBase occurrence primitives) and the unit registry caches `u.<unit>` attribute lookups (cold Sankey on a real edge-heavy model ~436 → ~332 ms).

### Fixed
- Always-on / zero-occurrence hours no longer drop or double-book footprint: provisioned server capacity, storage baseline, and edge idle floors are attributed by explicit flat or equal shares instead of fallback-0/1 weights.
- Unused EdgeDevice components are part of the chassis: a component with no needs at a deployed pattern now books its embodied carbon with the deployment (previously booked nowhere) and its manufacturing is attributed across the pattern's carriers, so atom sums equal the device footprint unconditionally.
- Carbon provenance of shared jobs: a job shared across usage patterns in different countries now keeps each pattern's own grid intensity on its country-dependent (network/device) footprint, instead of blending it through a basis proportional to each pattern's overall traffic (web and edge).
- Jobs longer than their journey: a job whose run window spills past the journey's last start hour now has its full run window attributed to the pattern (and the impact-repartition Sankey builds over it instead of raising), for both web and edge systems.
- Unknown class names passed to the Sankey's `skipped_impact_repartition_classes` / `excluded_object_types` now raise `ValueError` instead of silently rendering unfiltered.

### Removed
- All legacy attribution machinery (net ~700 production lines): `ModelingObject`'s `*_impact_repartition*` calculated attributes, `attributed_*_footprint_per_source[_resolved]` and resolution helpers, and every per-source repartition weight (ServerBase job weights, Storage shared-storage weights, Network overrides, Device per-step weights, EdgeDevice component-need weight chaining, external-API pass-throughs, container neutral-remainder logic).

## [21.1.5]

### Fixed
- Don't resolve a name matching another object's id into a reference. ModelingObject.from_json_dict treats a scalar string attribute as an object reference when it equals an existing object's id. The name attribute is always a plain label, never a reference, so excluding it (alongside id) prevents an object whose name equals another object's id from having its name silently resolved into that object.

## [21.1.4]

### Fixed
- `EcoLogitsGenAIExternalAPIServer` now spreads each job's per-request energy,
  usage GWP, and embodied GWP over its `request_duration` instead of booking the
  whole amount in the request's start hour. Mirrors the network/storage
  per-hour-spread idiom (`per_request × (1h / request_duration) ×
  hourly_avg_occurrences_across_usage_patterns`), so a video-generation job
  longer than an hour (e.g. a ~62 min Kling job) lands across the hours it runs.
  Totals are unchanged — redistribution in time only.
- Deduplicate UsageJourney.jobs to avoid double-counting repeated jobs.

## [21.1.3] - 2026-06-01

### Fixed
- Count-and-multiply job occurrences per step in update_dict_element_in_hourly_occurrences_per_usage_pattern to avoid recursion on highly-referenced jobs.
- Bump object id length from 6 to 12 hex chars to avoid silent collisions.

### Added
- Communication files updates.

## [21.1.2] - 2026-05-26

### Fixed
- Accept source/confidence/comment in EmptyExplainableObject. Forward these kwargs to the base ExplainableObject constructor and preserve them in __deepcopy__. Ecologits builder passes source=... when constructing empty TPS/TTFT values, which previously raised TypeError.

## [21.1.1] - 2026-05-26

### Fixed

- EdgeUsagePattern attribution KeyError when journey has no jobs: country_dependent_usage_footprint dereferenced network.use_footprint_per_usage_pattern[self] unconditionally, which KeyErrors when the EdgeUsageJourney has no recurrent server needs (and therefore no jobs registering the pattern in the network dict). Switch to .get(..., EmptyExplainableObject()) and add a comment explaining the no-jobs case. The edge_device side is the inverse: it is always populated for any pattern in the journey, so the safe .get() there was hiding intent — switched to [self] to fail loud on real desyncs.

## [21.1.0] - 2026-05-26

### Added
- `efootprint.modeling_templates` package shipping three how-to reference systems
  (`database_modeling`, `machine_learning_workflow`, `server_to_server_interaction`)
  as JSON, alongside re-runnable Python authoring scripts under
  `efootprint/modeling_templates/how_to/_authoring/` and a typed registry with
  public helpers `list_how_to_templates`, `get_template`, `load_template_system`.
- `docs_sources/doc_utils/doc_topic_registry.py` mapping `{doc:topic}` placeholder
  ids to mkdocs source filenames; wired into `generate_object_reference.py` and
  validated by `tests/test_descriptions.py`.
- `tests/test_modeling_templates.py` covering template load, JSON-to-system
  round trip, total-footprint compute, authoring-script round-trip stability,
  metadata schema, doc-path existence, and the How-to → template reverse link.
- `extra.interface_base_url` in `mkdocs.yml` for the "Try this interactively"
  deep links on the How-to pages. Enabled via the `mkdocs-macros-plugin` dev
  dependency so the `{{ config.extra.interface_base_url }}` Jinja syntax
  actually resolves at build time.

### Changed
- `mkdocs.yml` nav: added `Web vs edge modeling` under Explanation, plus
  `hardware_edge_index.md` and `usage_edge_index.md` landing pages for the Edge
  sub-buckets in the Reference section.
- `CONTRIBUTING.md` documents the manual `mkdocs build --strict` pre-merge check.

### Removed
- Stub pages `docs_sources/mkdocs_sourcefiles/design_deep_dive.md` and
  `evolution_across_time.md`, along with their `mkdocs.yml` nav entries and
  the dangling links to `design_deep_dive.md` from `explanation_overview.md`,
  `get_started.md`, and `why_efootprint.md`.

## [21.0.1] - 2026-05-19

### Fixed
- Correct shared `UsageJourney` / `EdgeUsageJourney` usage attribution across countries by keeping
  country-dependent device, edge-device, and network energy on the target pattern, while splitting neutral upstream
  usage by activity volume.
- Flush `_attributed_footprint_cached_property_names` caches on incremental `usage_impact_repartition` element
  updates, not only on bulk recomputation, so attributed-footprint reads stay consistent after leaf-input mutations.
- Also flush an impact source's own `attributed_*_footprint(_per_source)` caches when its outgoing repartition is
  rewritten. Previously only the downstream container's cache was flushed, leaving the source's cache referencing the
  pre-mutation `use_footprint` / `instances_manufacturing_footprint`; the staleness then propagated up through the
  attribution chain. Gated on `is_impact_source` to keep intermediate objects' still-valid caches intact.
- `ExplainableHourlyQuantities.__truediv__` no longer double-applies the unit-conversion factor when the two
  operands have different (but dimensionally-compatible) units. The helper `align_temporally_quantity_arrays` was
  being called with `equalize_units=True`, which silently scales the denominator's magnitude into the numerator's
  unit; the result was then labeled with the raw `self.unit / other.unit` ratio, so callers reading the result
  in a downstream unit (e.g. `.to(u.concurrent)`) saw values off by the conversion factor (60x for s/min,
  3600x for s/h, etc.). Now matches `__mul__` by passing `equalize_units=False`. This corrects, for example, the
  per-`UsageJourneyStep` repartition produced by `Device.usage_impact_repartition_weights` when steps have
  different `user_time_spent` units, which previously did not sum to 1 across keys.
- `UsageJourney` / `EdgeUsageJourney` `attributed_use_footprint_per_usage_pattern` now raises `ValueError`
  if the neutral remainder (`attributed_use_footprint − country_dependent total`) is negative at any hour:
  this invariant cannot break in a correct attribution chain, and surfacing it loudly avoids silently emitting
  negative neutral-share allocations. Zero-activity hours are handled explicitly so 0/0 doesn't leak NaN into
  per-pattern attribution. The scalar-vs-array zero-total branch is simplified.

### Changed
- `UsageJourney` / `EdgeUsageJourney` expose `usage_impact_repartition_weights` as a `@property` returning
  `manufacturing_impact_repartition_weights` (the pure activity-volume weights), instead of routing the usage phase
  through a framework-side fallback. This keeps `_compute_default_impact_repartition_weight` uniform across phases
  and aligns the journey classes with the convention already used by `Network`.

### Added
- `ModelingObject.attributed_manufacturing_footprint_per_source_resolved` and
  `attributed_use_footprint_per_source_resolved` parametrize per-source attribution with
  `skipped_object_types` and `excluded_object_types`. Default arguments reproduce the cached
  `attributed_*_footprint_per_source` dicts; with arguments, skipped intermediates are traversed through with
  per-parent rescaling (so each parent's flow into a skipped object distributes to its descendants instead of
  using the skipped object's global mix), and excluded subtrees are dropped with surviving branches recomputed
  from non-excluded leaves. `ImpactRepartitionSankey` now consumes this API instead of owning recursive
  attribution traversal itself.

### Changed
- Skipped impact sources that expose a `footprint_breakdown_by_source` are now replaced by their rescaled
  breakdown children inside `resolve_attributed_footprint_per_source` (model layer) instead of in the Sankey
  renderer's `_handle_impact_source`. The renderer keeps the decoration breakdown beneath non-skipped impact
  sources, so the convention "attribution semantics belong on model/domain objects, not renderers" now holds
  end-to-end. `resolve_attributed_footprint_per_source` is split into a public entry point and a private
  `_resolve_recursive` helper (no more `_visited` leaked into the public signature), and the redundant
  `_sum_attribution_leaves` walk is folded into the recursive resolver so a single traversal owns the
  post-exclusion semantics. `ImpactRepartitionSankey` dispatches through the public resolved-attribution methods
  and memoizes per-build to avoid quadratic re-resolution at deeper tree levels.
- Added `divide_or_fallback(numerator, denominator, fallback=0)` in `explainable_hourly_quantities`. The seven
  sites that needed to dispatch between `ExplainableHourlyQuantities.divide_with_zero_fallback` and the regular
  `/` operator (resolve helpers, `_update_dict_element_in_impact_repartition`, both `_neutral_activity_share`,
  `EdgeDevice._compute_component_need_weight`, `ServerBase.update_dict_element_in_job_repartition_weights`) now
  call the helper instead of repeating the `isinstance` dispatch inline.

## [21.0.0] - 2026-04-29

### Changed
- `Source` is now a top-level JSON entity with a deterministic id. `ExplainableObject.source` is serialized as a string id-ref (`"source": "<source_id>"`) and the system JSON gains a top-level `"Sources"` block keyed by id. Sentinel ids `"user_data"` and `"hypothesis"` re-identify the live `Sources.USER_DATA` / `Sources.HYPOTHESIS` Python singletons across reloads. Source application during JSON load is centralized in `_apply_json_metadata`; per-subclass `from_json_dict` no longer constructs `Source` instances. `upgrade_version_20_to_21` migrates v20 systems forward by hoisting inline source dicts and rewriting refs.

### Added
- `ExplainableObject` gains `confidence` (`"low"` / `"medium"` / `"high"` / `None`) and `comment` (`str | None`) attributes, settable at construction time on all subclasses. Both default `None`, are omitted from JSON when `None`, round-trip cleanly, and propagate through `__copy__`. Loading JSON without these fields yields `None`.

## [20.1.0] - 2026-04-28

### Fixed
- Factor dependencies to fixed_nb_of_instances and server.server_type in Storage’s update_nb_of_instances. Before, dependency to server.server_type could be missed.

### Updated
- Remove object name from explainable attributes labels to improve readability. label_with_name, label_with_source and label_with_name_with_source properties have been introduced to give the possibility to keep the name in the label when needed.
- md files have been refactored in the repository to facilitate spec-driven development.

### Added
- Single source of truth descriptions in e-footprint modeling objects. Docstrings for all classes and update_ methods, + class attribute param_descriptions for input parameters, and optional disambiguation and pitfalls class attributes. Reference documentation has been updated to display those descriptions in the documentation, and they will also be used in the interface to display tooltips and help texts.

## [20.0.2] - 2026-04-23

### Fixed
- upgrade_version_19_to_20 to handle Network’s bandwidth_energy_intensity and Storage’s carbon_footprint_manufacturing_per_storage_capacity.

## [20.0.1] - 2026-04-22

### Fixed
- Return upgraded system_dict from json_to_system. Migrations that add new class keys (e.g. RecurrentEdgeStorageNeed in v16->v17) were applied to an internal deepcopy and never reached the caller's dict, so downstream code indexing by migrated class names would KeyError. json_to_system now returns the upgraded dict as a third value; callsites unpack it (or ignore it with _) explicitly.

## [20.0.0] - 2026-04-22

### Fixed
- Introduce distinct pint dimensions for bytes in RAM and storage contexts. Introduce [information_ram] and [information_stored] dimensions alongside [information] so that composite units like kWh/GB (network bandwidth energy intensity) no longer simplify away against RAM or storage bytes. Add v19 → v20 migration to append _stored / _ram suffixes on affected JSON attributes and upgrade VideoStreaming.bits_per_pixel from dimensionless to bit. Fix the aggregation strategy to prefer sum over mean when a flow-like factor (energy, mass, occurrence) is combined with a rate marker.

## [19.0.2] - 2026-04-20

### Fixed
- Scale EdgeDevice manufacturing and use footprint breakdowns by total_nb_of_units. manufacturing_footprint_breakdown_by_source and use_footprint_breakdown_by_source previously returned per-single-device values while instances_manufacturing_footprint and use_footprint are totals across all device units. Now each component's share is multiplied by total_nb_of_units, and the structure manufacturing share is derived from structure_manufacturing_footprint_per_usage_pattern (already scaled). Sum of breakdowns now matches the edge device totals, as asserted by a new integration test in the edge_device_group suite.

### Changed
- Set base_compute_consumption default to 0 in EdgeComputer and EdgeCPUComponent.

## [19.0.1] - 2026-04-14

### Fixed
- In ExplainableObjectDict’s _remove_self_from_key_contextual_containers, remove containers in key.contextual_modeling_obj_containers that have dict_container equal to self instead of setting their modeling_obj_container to None. The old logic created stale references. Now the removed objects will be garbage collected. 
- Add no_cycle_validation in EdgeDeviceGroup.

### Changed
- Add key type in EdgeDeviceGroup’s parameters’ ExplainableObjectDict typing and extend compute_classes_generation_order to take it into account. Removed deprecated classes_outside_init_params_needed_for_generating_from_json from EdgeDeviceGroup since this relationship is now carried with ExplainableObjectDict key typing.

## [19.0.0] - 2026-04-13

### Added
- Introduce nb_of_units in EdgeComponents, and EdgeDeviceGroups to be able to represent complex structures like buildings with floors and different equipement groups and sub-groups within each floor. This change required a json upgrade handler, hence bumping to version 19.0.0.

### Fixed
- _compute_mod_objs_computation_chain_from_old_and_new_collection logic: Build added-object computation chains in the previewed new collection state so contextual dependents are discovered before recomputation. This fixes local rollback for tests that delete and recreate jobs through UsageJourneyStep.jobs, where Job.networks must include the network during chain construction.

### Changed
- Introduce proper closures in integration tests, so that an integration test failing doesn’t create a cascade of failing tests because the system is left in a broken state after the first failure.

## [18.0.0] - 2026-04-01

### Changed
- Remove useless "+ no value" and "- no value" from formulas.

### Fixed
- Validate aggregated EdgeWorkloadComponent workload does not exceed 100%.
- Rename validated_recurrent_need to recurrent_need_validation so it is rightly excluded from calculated attributes in the interface.
- Fixed _get_unit_family in display.py module so the correct unit family is kept for occurrence, concurrent, byte, and byte_ram, which are all dimensionless compatible units.
- Storage nb_of_instances uses raw value (no ceiling) when server is serverless.
- Introduce byte_stored unit so cumulative storage needs use mean aggregation instead of sum. Cumulative storage is a stock (data at rest), not a flow. Summing hourly snapshots produced meaningless totals. The new byte_stored unit (parallel to byte_ram) gives storage stock quantities the correct mean aggregation strategy. This change required a json upgrade handler, hence bumping to version 18.0.0.
- Fixed get_plot_aggregation_strategy by checking dimensionless units separately from the rest. The former implementation would incorrectly return mean for energy multiplied by a special dimensionless unit that should be aggregated as mean (for example, occurrence).
- convert_to_utc shifts data array instead of start_date anchor. Timeseries from form inputs express local timezone dynamics, but all modeling timeseries must be anchored at UTC midnight. Previously, convert_to_utc shifted start_date to a non-midnight UTC time, breaking the UTC-midnight invariant assumed by determine_global_time_bounds. Now the data is rotated instead, preserving the original start_date as the local timezone anchor while ensuring all timeseries are correctly aligned at UTC midnight. This will introduce a value shift at both ends of the timeseries, but this tradeoff is acceptable since it maintains overall volume and timeseries length.

## [17.1.0] - 2026-03-27

### Added
- Unified quantity display management to represent numerical values with 3 digits (by default) significant figures.
- Add validation_attributes and calculated_attributes_without_validations properties to ModelingObject, to be able to filter out validation attributes in the interface.

### Fixed
- Initialize dict-typed calculated attributes as ExplainableObjectDict during JSON reload. When loading a system from JSON without calculated attributes, from_json_dict was initializing all missing calculated attributes as EmptyExplainableObject. For attributes backed by ExplainableObjectDict (detected via update_dict_element_in_ method), this caused TypeError when downstream code checked membership with `in`. Now uses the update_dict_element_in_ convention to initialize those as ExplainableObjectDict instead.
- Add back manufacturing_impact_repartition_weights to Storage calculated attributes. It was wrongly omitted.

## [17.0.2] - 2026-03-23

### Changed
- Remove automatic addition of System class to ImpactRepartitionSankey’s skipped_impact_repartition_classes.

## [17.0.1] - 2026-03-23

### Fixed
- ServiceJob deletion logic. update_dict_element_in_impact_repartition_weights in ServerBase needed to handle the case where the service job’s hourly_avg_occurrences_across_usage_patterns was an EmptyExplainableObject.
- upgrade_version_16_to_17 to turn RecurrentEdgeComponentNeed pointing to EdgeStorage into RecurrentStorageNeeds,because now EdgeStorage type checking has become stricter.
- Introduced a distinction between manufacturing and usage impact repartition logics. Indeed, the usage repartition logic needs to take into account the electricity carbon intensity of countries, which manufacturing repartition logic doesn’t. This change increases substantially the weight of json files when saving a modeling with calculated attributes. This will be addressed in a future release.
- Fixed Storage impact repartition by attributing equally unused and base storage to jobs. Otherwise, a Storage object not called by any job wouldn’t attribute any impact at all.
- Various Sankey diagram fixes.
- New country not recomputed when appending EdgeUsagePattern to system. When computing the modeling objects computation chain for list/object changes, dynamic properties on the container (e.g. System.countries) were evaluated before the change was applied, missing newly discoverable objects. Fix by temporarily applying the new value during chain computation.

### Updated
- EcoLogits to version 10.0.0. Introduced the notion of tokens per second and time to first token in the EcoLogitsGenAIExternalAPI class.

### Added
- Sankey object type aggregation by canonical class in column titles.
- Instruction for local use of e-footprint as dependency using poetry.

## [17.0.0] - 2026-03-16

### Added
- Major e-footprint feature: impact attribution throughout the whole object chain. Now the impact of material objects (servers, networks, devices, edge devices, storage) is attributed to all the functional and usage objects that are linked to them (jobs, usage patterns, usage journeys, etc.) and not only to the object itself. This allows for a much more precise impact analysis and for the identification of the most impactful objects in the system, both from a material and a function prospectives.

### Changed
- Neglect the use footprint from storage objects for simplification.
- Don’t allow negative data stored for Job object anymore, as it was logically incompatible with the notion of data storage duration on the Storage object side.

## [16.0.6] - 2026-03-03

### Fixed
- When upgrading system data dict from version 15 to version 16, create the EcoLogitsGenAIExternalAPIServer in the upgraded dict because it is created by the EcoLogitsGenAIExternalAPI. 

## [16.0.5] - 2026-03-02

### Updated
- Boaviztapi version 2.0.3 ==> small update in call_boaviztapi_from_package_dependency.

### Fixed
- Robustify json_to_system’s is_loaded_from_system_with_calculated_attributes setting logic and fix upgrade_version_15_to_16.

## [16.0.4] - 2026-02-20

### Fixed
- Recomputation logic in ModelingObject’s self_delete. It would recompute all the computation chains of the attributes of the deleted object, when all that is necessary is only to compute the computation chain of the deleted object itself. This change significantly reduces the number of computations when deleting an object, and also prevents errors due to wrong recomputation order that can arise when adding computation chains that weren’t supposed to be added together. In particular, deleting an external api job would wrongly trigger recomputation of the external api object AFTER the recomputation of the potential other jobs linked to the same external api, which would lead to serialization problems because the external api jobs have attributes that depend on some external api attributes (which, being recomputed after, broke the natural computation order).

## [16.0.3] - 2026-02-20

### Changed
- In EcoLogitsGenAIExternalAPIJob, set unit of EcoLogits calculated attributes to gCO2-eq instead of kgCO2-eq when values are small, to improve auditability of results.

## [16.0.2] - 2026-02-19

### Fixed
- Make ExplainableQuantity registration in ExplainableObject subclass registry more specific, so that EcoLogitsExplainableQuantities aren’t parsed as ExplainableQuantities.
- ExternalAPI’s self_delete method to delete its server automatically, and EcoLogitsGenAIExternalAPIServer so that it handles the deletion without error (it recomputes before deleting, so must handle case where its external_api is gone).

### Changed
- Convert edge components and devices use footprint to kg.
- Improve EcoLogits calculations auditability by giving them a more precise source, and converting kWh to Wh when values are small.

## [16.0.1] - 2026-02-12

### Fixed
- Fix EcoLogits dependency to force upgrades.
- Add Dependabot configuration file to automate future EcoLogits updates.

## [16.0.0] - 2026-02-10

### Changed
- Introduced ExternalAPI class to model calls to external APIs like generative AI. The first implementation is EcoLogitsGenAIExternalAPI, which uses EcoLogits’ compute engine for modeling the impact of calling generative AI models. The old GenAIModel class has been deprecated in favor of the new class.

### Removed
- WebApplication class and its associated WebApplicationJob class, as the modeling of web applications wasn’t precise enough to be useful.

### Fixed
- In ServerBase, raise InsufficientCapacityError if available RAM or compute is zero, because there is a division by those numbers to compute raw number of instances.

### Changed
- Convert data calculated attributes in Job class to MB.

## [15.0.1] - 2026-02-03

### Fixed
- System servers to also take into account servers linked to edge usage patterns.

### Changed
- Updated to BoaviztAPI version 2.

## [15.0.0] - 2026-02-02

### Added
- Introduction of the RecurrentServerNeed object, new list attribute of EdgeFunction. This object links to an EdgeDevice, has a recurrent_volume_per_edge_device attribute that describes a recurrent volume of calls applied to all Jobs in its jobs attribute. In this way, it becomes possible to model the interaction between edge devices and servers, for example, downloading updates, playing online or uploading data to the cloud.

### Changed
- Increase BoaviztAPI cache duration to 7 days.

### Fixed
- Clip FFT numerical noise in compute_nb_avg_hourly_occurrences to avoid negative values that could lead to NegativeCumulativeStorageNeedError. In fact, for large timeseries and because of float32 precision, the inverse FFT could lead to small negative values that would then be cumulated and lead to negative cumulative storage need.

## [14.3.0] - 2026-01-27

### Added
- Cache system for Boaviztapi calls, with max cache size 50 MB and expiration time of 24 hours. This will reduce the number of calls to Boaviztapi and speed up the interface.

## [14.2.2] - 2026-01-27

### Fixed
- In ExplainableObject’s explain_nested_tuples method, accept also tuples as input, not only lists. In fact, the explain_nested_tuples_from_json paramaters is turned into a list if it has been json serialized, but it stays a tuple if it has been instead pickled (like by a Redis cache). 

## [14.2.1] - 2026-01-26

### Fixed
- Deepcopy preloaded json in ExplainableQuantity and ExplainableHourlyQuantities to_json methods, so that it doesn’t get updated in place and then create bugs if 2 to_json exports are made with save_calculated_attributes set to True and False.

## [14.2.0] - 2026-01-21

### Fixed
- Stop converting Storage data_storage_duration to hour in place when computing storage dumps.

### Changed
- Add __slots__ to ExplainableObject classes to reduce memory fragmentation. Reduces memory growth by 10 to 30% when repeatedly loading/destroying systems by using fixed-size object layouts instead of per-instance __dict__.

## [14.1.0] - 2025-11-28

### Added
- New countries in Countries class, to have all 126 countries with more than 5 million inhabitants covered. Countries than span several timezones get their capital timezone as timezone.

### Changed
- Set lifespan_validation value to EmptyExplainableObject in EdgeDevice, instead of copying self.lifespan, which is confusing.

## [14.0.4] - 2025-11-20

### Fixed
- Check that EdgeDevice lifespan isn’t inferor to its edge usage journey usage spans in the EdgeDevice class instead of in the EdgeUsageJourney class, because EdgeUsageJourney objects are computed before EdgeDevice objects in the canonical computation order.

### Added
- Tests that check all calculus dependencies in integration tests, to make sure that no calculated attribute depends on an attribute that is computed after it in the canonical computation order. It will ensure that the bug fixed in this version doesn’t happen again.

## [14.0.3] - 2025-11-20

### Fixed
- Add custom self_delete method to EdgeComputer and EdgeAppliance objects, because their hidden components need to be deleted when the EdgeComputer or EdgeAppliance is deleted.

## [14.0.2] - 2025-11-17

### Fixed
- Manually set calculus graph logical dependencies around InsufficientCapacityError raisings. This prevents errors where capacity checking wasn’t recomputed when an attribute that influences capacity was updated.

### Added
- to_json method to Source object and storages and cpus properties to EdgeDevice

## [14.0.1] - 2025-11-01

### Fixed
- Removed test import from core.

## [14.0.0] - 2025-11-01

### Added
- The base structure for edge devices is now to be composed of EdgeComponent objects. This complexifies in turn the structure of RecurrentEdgeDeviceNeeds, which now have a list of RecurrentEdgeComponentNeed objects as attribute. This allows for very precise modelings where processes run on specific components of edge devices (for example, a performance vs efficiency CPU, a network card, a GPU, etc.). To keep retrocompatibility with previous logic, EdgeComputer and EdgeAppliance are now builder classes, that create the required EdgeComponent objects in the background. In the same way, RecurrentEdgeProcess and RecurrentEdgeWorkload are now builder classes that create the required RecurrentEdgeComponentNeed objects in the background.
- ModelingObjects can now specify object relationships entanglements through the attribute_update_entanglements property. This is used notably in the RecurrentEdgeProcess object, so that when its edge_device attribute is updated, all RecurrentEdgeComponentNeed objects linked to the RecurrentEdgeProcess are also updated to link to the new EdgeComponent objects of the new EdgeComputer.

### Changed
- If there is an error during the processing of a ModelingUpdate, all changes are reverted before raising the error. This ensures that the model remains in a consistent state even if an error occurs during a batch of changes.

## [13.0.1] - 2025-10-27

### Fixed
- Set efootprint_classes_dict as input to version upgrade handler functions so that the upgrade logic can also apply to extension classes defined outside e-footprint package.

## [13.0.0] - 2025-10-24

### Changed
- **[BREAKING]** Replaced dimensionless units with semantic units for timeseries attributes to enable proper aggregation:
  - `occurrence`: discrete events aggregated by sum (e.g., hourly_usage_journey_starts, hourly_occurrences_per_usage_pattern)
  - `concurrent`: concurrent counts aggregated by mean (e.g., nb_usage_journeys_in_parallel, nb_of_instances, raw_nb_of_instances)
  - Use of dimensionless unit is now forbidden in timeseries.
- Introduced `byte_ram` units (GB_ram, MB_ram, etc.) to distinguish RAM allocation from data transfer:
  - RAM attributes in ServerBase, EdgeComputer, JobBase classes now use byte_ram units
  - RAM timeseries (hour_by_hour_ram_need, recurrent_ram_needed, unitary_hourly_ram_need_per_usage_pattern) now use byte_ram units
- Unit mappings defined at base class level automatically apply to all subclasses (e.g., JobBase mappings apply to Job, GPUJob, etc.)
- Use objects instead of object ids as keys in System manufacturing_footprints and use_footprints dictionaries. This allows for easier object data fetching when plotting.

### Added
- `ModelingObject.is_subclass_of()` method to check class inheritance via Method Resolution Order
- Retrocompatibility with version 12 JSON files through automatic upgrade handler that:
  - Migrates dimensionless units to occurrence/concurrent based on attribute semantics
  - Appends _ram suffix to byte units for RAM attributes while preserving power of ten (MB → MB_ram, GB → GB_ram, etc.)
  - Uses inheritance checking to apply migrations to all subclasses automatically

## [12.0.0] - 2025-10-17

### Changed
- Introduced EdgeFunction class to encapsulate RecurrentEdgeResourceNeed objects. EdgeUsageJourney now takes edge_functions parameter instead of edge_processes and edge_computer parameters.
- RecurrentEdgeProcess now requires edge_device parameter during initialization instead of being linked via EdgeUsageJourney.
- Introduce EdgeAppliance class to model simple edge devices that don’t do compute but still consume power.

### Added
- Retrocompatibility with version 11 json files through automatic upgrade handler.

## [11.2.4] - 2025-09-30

### Changed
- Update graphical interface link to https://e-footprint.boavizta.org/.
- When plotting, return figure object from plot method, so that the figure is editable outside e-footprint.

## [11.2.3] - 2025-09-22

### Fixed
- Don’t add system to mod objs computation chain when it is already naturally present.
- Children and ancestors loading logic from json. When a usage pattern was added to a system, a job object loaded from json that was part of the calculation wouldn’t rightly save its calculation graph logic to json, which would then compromise subsequent recomputations.

## [11.2.2] - 2025-09-19

### Fixed
- When generating recurrent edge process storage need over edge usage pattern timespan, if the timespan doesn’t start on a Monday 00:00, set the first values of the storage need to 0 until the first Monday 00:00, so that if storage need increases during beginning of the week then decreases at the end of the week, it doesn’t go negative.

## [11.2.1] - 2025-09-12

### Fixed
- In RecurrentEdgeProcess class, generate hourly quantities over number of parallel edge usage journeys from edge usage pattern instead of generating over number of hourly edge usage journey starts. In fact, the number of parallel edge usage journeys takes into account the usage span of the edge usage journey, while the number of hourly edge usage journey starts doesn’t. This bug fix leads to significant changes in the results when the edge usage journey duration is long compared to the length of edge usage journey starts (which can often be the case).

## [11.2.0] - 2025-09-09

### Added
- Possibility to add ExplainableRecurrentQuantities to another ExplainableRecurrentQuantities or an ExplainableQuantity.

### Changed
- Increased EdgeDevice default lifespan value to 6 years, to make it equal to default EdgeUsageJourney usage_span value and default EdgeStorage lifespan.

## [11.1.0] - 2025-09-02

### Changed
- Removed single edge usage pattern to edge usage journey constraint. Now several edge usage pattern can have the same edge usage journey as parameter.
- Removed single edge usage journey to edge process link constraint. Now edge usage journeys can be reused in different edge processes.
- Renamed SourceRecurringValues and ExplainableRecurringQuantities into SourceRecurrentValues and ExplainableRecurrentQuantities, to keep consistency with RecurrentEdgeProcess.

## [11.0.0] - 2025-08-28

### Added
- EdgeStorage, EdgeDevice, RecurrentEdgeProcess, EdgeUsageJourney and EdgeUsagePattern objects, to be able to model a usage that depends on a number of devices sold / produced, in addition to the existing possibility of modeling an absolute usage with a web centralized infrastructure that has to be sized to meet the demand. System object now takes an edge_usage_patterns parameter as input, but older json files remain compatible.

### Changed
- Optimized speed of compute_nb_avg_hourly_occurrences function by a order of magnitude of 1000x.

## [10.1.15] - 2025-07-22

### Fixed
- Remove "a" alias for year in Pint units, keep only yr, year and julian_year.
- Add *args and **kwargs to ContextualModelingObjectAttribute’s __setattr__.

## [10.1.14] - 2025-07-22

### Changed
- Simplify compute_hourly_data_exchange_for_usage_pattern logic by using hourly_avg_occurrences_per_usage_pattern. About 30% speed increase.
- Introduce update_storage_needed, update_storage_freed and update_automatic_storage_dumps_after_storage_duration instead of treating them as properties and recomputing them more than needed. About 10% speed increase.
- Don’t include CSS escaped name in ModelingObject ids to reduce json size. About 15% json size reduction in big modeling.
- Custom unit registry to optimize Pint’s unit conversions. About 5% speed increase.
- Improved performance analysis tooling.

## [10.1.13] - 2025-07-11

### Added
- Custom InsufficientCapacityError and NegativeCumulativeStorageNeedError for servers and storage so that insufficient capacity values can be captured for subsequent error handling.

### Changed
- Removed unnecessary hourly_occurrences_across_usage_patterns calculated attribute in Job class.

## [10.1.12] - 2025-07-03

### Fixed
- Make sure __copy__ doesn’t create links to copied objects, to allow for the automatic garbage collection of copied objects.

### Changed
- Introduce computation of ExplainableObject flat tuple formulas as intermediary step before printing explanation, to allow for different formattings in different contexts (notably web application).
- Count number of live objects in performance tests to make sure that there are no memory leaks.

## [10.1.11] - 2025-06-23

### Changed
- Various optimizations that slightly increase speed and divide memory footprint by 2.
- Boavizta API is now always call via web by default and only fallbacks to package call if web call fails.

## [10.1.10] - 2025-06-18

### Changed
- Use float instead of np.float32 for ExplainableQuantity values to avoid decimal issues (like 1.2 turning into 1.1999999999999997).

## [10.1.9] - 2025-06-18

### Fixed
- Include start_date and timezone to ExplainableHourlyQuantity json dump even when object hasn’t been rehydrated.

## [10.1.8] - 2025-06-18

### Changed
- Use numpy instead of pandas for time series calculations to improve performance and reduce memory usage. About 20x performance gains 🙌!!
- Cache ObjectLinkedToModelingObj attributes like id or dict_container to avoid recomputing them each time they are accessed and speed up calculus graph parsing. 2x performance gain on complex edits.
- Use float32 instead of float64 for time series values to reduce memory usage and improve performance.
- Various other performance improvements in e-footprint logic. Now about 95% of compute time is spent computing the calculations and not in the e-footprint logic itself.

## [10.1.7] - 2025-06-11

### Fixed
- When deleting an object, set modeling object container of its attributes to None to break all links they have with other object attributes in the calculation graph.

## [10.1.6] - 2025-06-06

### Fixed
- Launch modeling object computation chain after Service init to make sure servers raise errors if not enough resources + recompute systems because they depend on the server.
- Test that system is loaded from json with calculated attribute by checking that calculated attribute name is in json dict and not that calculated attribute value is not EmptyExplainableObject, because in rare case (now tested) the only calculated value could be EmptyExplainableObject and then lead to incorrectly triggering the after_init method of the object

### Changed
- Improve quality of errors raised in the process of calculation graph parsing to facilitate debugging.

## [10.1.5] - 2025-06-04

### Fixed
- Compute server attributes after installing service on it to raise error if server doesn’t have enough resources to run the service.

## [10.1.4] - 2025-06-03

### Fixed
- Rehydrate children calculus graph relationships from json when setting ExplainableObject modeling obj container. In cases when an object is deleted after having been loaded from json it allows to make sure that children get to track their ancestors before the ancestors are updated.

## [10.1.3] - 2025-06-02

### Fixed
- Stop including dict containers in ExplainableObject attr_updates_chains. Instead include directly ExplainableObjectDict elements to clarify calculus graph logic.
- In ExplainableObject only run compute_explain_tuples only if new_modeling_obj_container is not None.

## [10.1.2] - 2025-06-02

### Fixed
- In ModelingObject’s from_json_dict, only set trigger_modeling_updates to True at the end of object creation if parameter set_trigger_modeling_updates_to_true is True
- ModelingUpdate recomputation order to handle rare case where an attribute must be recomputed both because object relationships changed and an object input changed.
- ObjectLinkedToModelingObj id property to incorporate dict key when object is a value within an ExplainableObjectDict. Needed to fix compute_ancestors_not_in_computation_chain and set_modeling_obj_container logic in replace_in_mod_obj_container_without_recomputation.

## [10.1.1] - 2025-05-28

### Changed
- Handle explainable objects deserialization through ExplainableObject.from_json_dict and allow for extensibility with the register_subclass classmethod of ExplainableObject. In this way, new ExplainableObject subclasses can be created in another project (the interface project for example), registered and deserialized, without having to modify the e-footprint codebase.
- In the same vein, a from_json_dict method has been added to the ModelingObject class.

## [10.1.0] 2025-05-25

### Added
- Possibility to save calculated attributes when serializing system to json.
- Performance tests that make sure that big system (135 objects) serialization and deserialization take less than 50 ms.

### Changed
- Simplify calculation graphs by making only appear calculations that are attributes of a modeling object and not calculations that have labels (because all calculatinos that are attributes of a modeling object have labels but some calculations that have a label don’t belong to a modeling object).
- Order of Storage parameters.

## [10.0.11] 2025-05-04

### Fixed
- Create GPUJob object to be able to create a custom call to a GPU server with no service installed. Using Job with compute_needed in gpu unit resulted in a unit check error.

## [10.0.10] 2025-04-30

### Fixed
- Fix ecologits version to 0.6 in pyproject.toml to avoid breaking changes in the ecologits package.
- Fix ContextualModelingObjectAttribute type checking so that passing a wrong modeling object input to another modeling object raises a helpful error

### Changed
- efootprint hypothesis label and better units for default values like average carbon intensity (g/kWh instead of kg/kWh).

## [10.0.9] 2025-04-10

### Fixed
- Make sure simulated and reference timeseries have same unit when plotting.
- Remove duplicate datetime indexes arising from DST changes by summing values with same datetime index.

## [10.0.8] 2025-04-08

### Fixed
- Use date_range instead of period_range in pandas dataframes to facilitate timezone and DST management.

## [10.0.7] 2025-04-08

### Fixed
- Use ids instead of names in system manufacturing and use footprints propertys to avoid overwrites in cases where several objects have the same name.

## [10.0.6] 2025-04-01

### Changed
- Attributes positivity is now checked when attributes are set. For now only the data_stored attribute of the Job class is allowed to be negative.
- The Boaviztapi is now a dependency of e-footprint so there is no need no do a network call to query its data. Setting the environment variable CALL_BOAVIZTAPI_VIA_WEB to any value will fallback to the web call. This might be useful for launching e-footprint python scripts repeatidly as the boavizta package may take several seconds to load.

### Fixed
- Boaviztapi data parsing logic in BoaviztaCloudServer class. The CPU and RAM values used were the ones of the platform and not the virtual machine, which resulted very wrong values.

## [10.0.5] 2025-03-27

### Fixed
- Computation update logic when system usage patterns are updated.

## [10.0.4] 2025-03-25

### Fixed
- Make calculations possible even if usage journey duration is 0.
- Cast default null values to float in create_hourly_usage_from_frequency to prevent subsequent automatic casting to int.
- Create round method for EmptyExplainableObjects so that an empty System can be created.

## [10.0.3] 2025-03-20

### Fixed
- Stop automatic rounding of ExplainableHourlyQuantities when converting their unit.
- Round total system footprint to the tenth of gram.

## [10.0.2] 2025-03-04

### Fixed
- Don’t exclude all attributes starting with "previous" or "initial" from ModelingObject json representation.
- log warning only if json efootprint version is different from the current efootprint version.

### Changed
- Upgrade ecologits to 0.6 version.
- Small logging improvements.

## [10.0.1] 2025-02-27

### Fixed
- Make sure version 9 to 10 json upgrade doesn’t break when the json doesn’t have "Hardware" in its keys.

### Changed
- round time series in json by default at 3 decimals and remove rounding of devices manufacturing footprint in computation.

## [10.0.0] 2025-02-20

### Changed
- Make canonical computation order depend on class inheritance of base efootprint classes instead of a full explicit list of all e-footprint classes.
- json_to_system function now takes a dict of all e-footprint classes as input.
- These changes will allow for extendability of e-footprint classes in projects that use e-footprint as a dependency. As long a the new classes are subclasses of the base e-footprint classes defined in the CANONICAL_COMPUTATION_ORDER variable in [efootprint.core.all_classes_in_order](https://github.com/Boavizta/e-footprint/tree/main/efootprint/core/all_classes_in_order.py), they will be taken into account in the canonical computation order. The extended classes will have to be added to the dict of all e-footprint classes passed to the json_to_system function.

### Added
- retrocompatibility with version 9 json files.

## [9.1.5] 2025-02-17

### Fixed
- Pass check_input_validity parameter from GenAIModel’s __setattr__ to its super()’s __setattr__ method to avoid unnecessary input validity checks.
- Set output token count label in GenAIJob.

### Changed
- Only log attribute updates in ModelingObject to reduce the number of debug logs.

## [9.1.4] 2025-02-04

### Fixed
- Installable services logic.

## [9.1.3] 2025-02-03

### Fixed
- When deleting an object only launch recomputations if trigger_modeling_updates is True.

## [9.1.2] 2025-02-03

### Fixed
- Fix order of providers in GenAIModel provider list values.

## [9.1.1] 2025-02-01

### Changed
- Don’t check inputs validity in json_to_system for performance optimisation.

### Fixed
- Remove storage from servers default values both for performance and consistency reasons (an object attribute should not be treated as a value).

## [9.1.0] 2025-02-01

### Added
- Boolean launch_system_computations in json_to_system function to allow for not launching system computations after loading it from a json file. Will be useful for avoiding unnecessary computations in the interface.

### Fixed
- Include ecobenchmark csv file in package so that it doesn’t ever has to be downloaded from the internet.

### Changed
- Optimized usage journey step dependencies to reduce required computations when jobs are updated.

## [9.0.3] 2025-01-31

### Fixed
- Use modeling object’s __setattr__ method in json_to_system to ensure that modeling object containers are always correctly set (the logic had been forgotten for EmptyExplainableObjects).
- Set JobBase as required class for UsageJourneyStep jobs attribute, to keep it generic.

## [9.0.2] 2025-01-30

### Fixed
- Define list_values and conditional_list_values in ServerBaseClass instead of Server and GPUServer to ensure consistency.

## [9.0.1] 2025-01-29

### Fixed
- In json_to_system calculated attributes are initialized to EmptyExplainableObjects to avoid errors in corner cases like a Network with no associated jobs.

### Changed
- Only supported Python version is now 3.12.

## [9.0.0] 2025-01-29

### Added
- Introduction of the concept of Services with VideoStreaming, WebApplication and GenAIModel classes, and their associated jobs VideoStreamingJob, WebApplicatioJob and GenAIJob.
- BoaviztaCloudServer class to replace the Boavizta builder functions. This change allows for better calculation graph tracking and to be able to update BoaviztaCloudServer instances attributes and benefit from the recomputation logic.
- GPUServer class with its compute attribute in new unit gpu.
- All e-footprint objects now have default values and a from_defaults method.

### Changed
- Data upload and data download have been suppressed in the Job class and replaced by a single data_transferred attribute. This removes the ambiguity around the notion of data upload and download (is it in reference to the device ? to the server ?) and simplifies the model.
- UserJourney and UserJourneyStep classes have been renamed UsageJourney and UsageJourneyStep to better reflect their generic purpose.
- The notion of cpu needed in jobs and servers has been abstracted to compute to better handle different compute types like cpu and gpu.

## [8.2.1] 2025-01-07

### Fixed
- Wrap ModelingObjects into ContextualModelingObjectAttribute and lists into ListLinkedToModelingObj in json_to_system function so that all ModelingObject attributes inherit from ObjectLinkedToModelingObj class. This change fixes recomputation of ModelingObject or list attributes when the system is loaded from a json file.

## [8.2.0] 2025-01-06

### Changed
- Simulation object changed into ModelingUpdate. This change allows the use of the ModelingUpdate object anywhere the optimized recomputation logic needs to be called + it allows for the possibility to make optimized batch changes on the baseline model. This change will allow greater flexibility in the evolution of e-footprint’s input data structure by removing the need to duplicate the recomputation logic for each input data structure.

## [8.1.0] 2024-12-20

### Added
- Possibility to make simulations of changes in the future. A simulation is a date in the future and the list of changes that will happen at this date. The changes can be the addition of a new object, the deletion of an object, the modification of an object attribute, the addition of a new link between objects, the deletion of a link between objects, the modification of a link between objects. The simulation can be run on a system to see the impact of the changes on the system's carbon footprint.

## [8.0.1] 2024-11-12

### Fixed
- When the fixed_nb_of_instances attribute of an OnPremise server or a Storage object was set to None, the calculation graph wouldn’t be tracked and so no uptstream recomputation was triggered if the fixed_nb_of_instances attribute was updated. Now, the fixed_nb_of_instances attribute is set to EmptyExplainableObject by default, which allows to build the calculation graph and recompute attributes that depend of the fixed_nb_of_instances logic, when the fixed_nb_of_instances attribute is updated.
- OnPremise and Storage’s update_nb_of_instances used to break when raw_nb_of_instances was EmptyExplainableObject. Now fixed.

## [8.0.0] 2024-11-04

### Changed
- A Storage object can now be linked to only one Server object and gets its average_carbon_intensity and power_usage_effectiveness attributes from its server. This change simplifies the hardware part of the model and makes it more realistic.

### Added
- Storage has now an attribute "fixed_nb_of_instances" to specify the number of instances of a storage object like it's already implemented for servers.
- New time builders have been added
- Boavizta builders have been enriched (mainly the Storage part).


## [7.0.1] 2024-10-28

### Fixed
- Object relationship graph. Now links are shown between objects even if there is an ignored object in the chain of links.
- Network use footprint calculation logic. If a job was linked to a usage pattern not linked to the Network, the calculation would raise a KeyError. Now, the Network use footprint calculation logic only loops on usage patterns common to jobs and Network and can handle such cases.

### Changed
- Simplify __repr__ method of ModelingObject class to make it return less characters.

## [7.0.0] 2024-10-7
- Storage is now an attribute of server objects. This change simplifies the hardware part of the model and makes it more realistic.

## [6.0.2] 2024-10-02

### Fixed
- Make copies of event duration values before converting them to hour to use them in calculations, not to convert the original value in place.

## [6.0.1] 2024-09-27

### Fixed
- Label has been added in System class to display its calculations in the graph.

## [6.0.0] 2024-09-27

### Added
- Introduce in job Object the attribute "data_stored". This attribute is the amount of data stored by the job in the storage. It can be negative if the job deletes data from the storage.

## [5.0.0] 2024-09-20

### Changed
- Supress Service object and transfer its functions to Server and Storage. Now jobs directly link to servers and storage. This change simplifies e-footprint’s object structure and removes the ambiguity surrounding the term Service.

## [4.0.0] 2024-09-11

### Changed
- Major update: usage is now described as hourly number of user journey starts. This allows for a chronological modeling and later will allow simulation of changes in the future.
- Server electricity consumption now depends on server load.

## [3.0.0] 2024-07-29

### Changed
- Suppress DevicePopulation object and transfer its functions to UsagePattern for simplification of object structure. This change removes an ambiguity around the notion of visits and number of devices: by removing the notion of devices and users from the model, only user journey frequency is kept and there remains no confusion possible between user journey frequency and user journey frequency per user (which has disappeared).
- Minor import order refactoring to comply better with PEP8 guidelines.

### Added
- Content in the documentation.

## [2.1.6] 2024-06-13

### Fixed
- Force ModelingObject and ExplainableObject ids to start with a letter and not contain backslashes.

## [2.1.5] 2024-06-06

### Fixed
- Make ModelingObject and ExplainableObject ids css escaped.

## [2.1.4] 2024-05-17

### Fixed
- System footprints by category and object graph legend aligns to the right if server impact is bigger than devices impact

## [2.1.3] 2024-05-16

### Changed
- Don’t round up the number of users in parallel as it creates very wrong results when there are few users in parallel.

## [2.1.2] 2024-05-16

### Fixed
- "ton" unit to "tonne" because in Pint a ton is equal to 2000 pounds and not 1000 kg.

## [2.1.1] 2024-05-16

### Fixed
- Remove useless title parameter from EmissionPlotter class.

## [2.1.0] - 2024-05-15

### Added
- Possibility to export raw html in plot_footprints_by_category_and_object System method.
- Possibility to resize plot_footprints_by_category_and_object output’s graph.

### Changed
- Improve emission diffs graph and harmonize its colors and legend with the plot_footprints_by_category_and_object graph.

## [2.0.5] - 2024-04-16

### Fixed
- In function json_to_system make sure that System ids don’t change at system loading time.

## [2.0.4] - 2024-04-16

### Fixed
- In function json_to_system make recompute Systems by using their __init__ and after_init methods to make sure that all their internal variables are initialized.

## [2.0.3] - 2024-04-15

### Fixed
- In function json_to_system make sure that all objects unlinked to a system compute their calculated attributes, and not only Services.

## [2.0.2] - 2024-04-15

### Fixed
- Loading of system from json when there is a service that is not linked to a usage pattern (case when a service is installed on a server but doesn’t receive requests).

## [2.0.1] - 2024-04-12

### Fixed
- Setup of previous attribute value for lists at e-footprint object initiation when using the json_to_system function, so that recomputation works fine when list attributes are updated.

## [2.0.0] - 2024-04-06

### Added
- Job object for the encapsulation of request information, to introduce the possibility to have multiple request to services for a single user journey step.
- Job builders from [Boavizta’s ecobenchmark](https://github.com/Boavizta/ecobenchmark-applicationweb-backend) data

## [1.3.2] - 2024-03-20

### Added
- Characterics of objects are now displayed when hovering over a node in an object relationship graph (to create such a graph use the object_relationship_graph_to_file method of the ModelingObject class).

## [1.3.1] - 2024-03-16

### Fixed
- set modeling obj container of ExplainableObjects created through json_to_system function so that accessing their id property doesn’t trigger a ValueError because of a null modeling_obj_container.
- Fixed ExplainableObject’s set_label method so that it doesn’t duplicate "from source.name" when reconstructing the object with the json_to_system function.

## [1.3.0] - 2024-03-15

### Added
- plot_emission_diffs method to System for easy analysis of System changes.
- Tutorial to documentation.
- System changes analysis in tutorial.

## [1.2.2] - 2024-03-08

### Added
- notebook parameter in object and calculus graph generation functions + set cdn_resources=in_line in pyvis Network objects to silence jupyter warning
- to_json, __repr__ and __str__ methods in ExplainableObject subclasses and ModelingObject.

### Changed
- quickstart as jupyter notebook

## [1.2.1] - 2024-02-29

### Added

### Changed

### Fixed
- Possibility to use fixed_nb_of_instances with the on_premise_server_from_config builder.

## [1.2.0] - 2024-02-29

### Added
- Possibility to specify the fixed number of on premise instances through the fixed_nb_of_instances attribute
- Doc generation logic with mkdocs. Here is the link to the [e-footprint documentation](https://publicissapient-france.github.io/e-footprint).

### Changed

### Fixed
- File paths in graphs generating functions

## [1.1.9] - 2024-02-12

### Added
- system_to_json and json_to_system functions in api_utils package in order to be able to save a system as json file and then load it and run computations. Saving of intermediate calculations will be implemented in another release.

### Changed
- calculated_attributes are now a property method instead of an attribute, to facilitate system to json and json to system flow.
- calculated attributes of System class are now properties for a more coherent syntax.
- Countries class is now made of country generator objects to avoid unwanted link between systems that would share a common country.
- System now inherits from ModelingObject

## [1.1.8] - 2024-02-02

### Added
- calculus_graph_to_file function in ExplainableObject to more easily create calculus graphs
- object_relationship_graph_to_file function in ModelingObject to more easily create object relationship graphs
- Generic self_delete method for ModelingObjects

### Changed
- System now inherits from ModelingObject

## [1.1.7] - 2024-01-29

### Added

### Changed
- Put ModelingObject list update logic in ModelingObject __setattr__ method
- Name server CPU capacity cpu_cores instead of nb_of_cpus to make it clearer

### Fixed
- Set input attribute label at attribute setting time and not after. Avoids a bug when the input attribute of a ModelingObject is the result of a calculation and hence has no label.

## [1.1.6] - 2024-01-29

### Added

### Changed
- Put all the naming logic that was in SourceValue and SourceObject classes into ExplainableObject

### Fixed
- Boaviztapi server builders to accommodate for Boaviztapi update. 

## [1.1.5] - 2024-01-18

### Added
- plot_footprints_by_category_and_object method to the System object, to display the CO2 emission breakdown by object type (server, storage, network, end user devices), emission types (from electricity and from manufacturing), and by objects within object types (for example, the share of each server within the servers).
- Default object builders that return a new object each time.
- Server builders based on the [Boavizta API](https://github.com/Boavizta/boaviztapi).

### Changed
- Suppress the notion of server_ram_per_data_transferred to simply directly specify the ram_needed for UserJourneyStep objects.
- More explicity quickstart with all attributes explicitely named and set.

### Fixed


## [1.1.4] - 2023-11-13

### Added

### Changed

### Fixed
- Don’t write logs to file by default to avoid unnecessary storage usage + be compliant with Streamlit Cloud security.

## [1.1.3] - 2023-11-13

### Added

### Changed

### Fixed
- Put data folder (for logs) inside module and set default log level to INFO.

## [1.1.2] - 2023-11-10

### Added
- Missing tests.
- Optimisations that can lead to 10x+ improvements in complex systems initiation speed.

### Changed
- Clarification of vocabulary in ExplainableObject class: an ExplainableObject now links to its children, to follow a genealogical logic.
- Graph colors for more color blindness friendliness. Reach out if this is still unsatisfactory !

### Fixed
- Object link recomputation logic: the launch_attributes_computation_chain function in the [ModelingObject class](./efootprint/abstract_modeling_classes/modeling_object.py) now allows for a breadth first exploration of the object link graph to recompute object attributes in the right order. 
 
## [1.1.1] - 2023-11-03

### Added

### Changed
 
### Fixed
- Possibility to have a null service as input for user journey steps (in cases when the user simply uses the device without any service call).
- UserJourney’s add_step method didn’t trigger setattr because of the use of the self.uj_steps.append(new_step) syntax, and hence didn’t trigger the appropriate recomputation logic. Fixed by replacing it with the self.uj_steps = self.uj_steps + [new_step] syntax.
- [graph_tools](./efootprint/utils/graph_tools.py) module doesn’t depend any more on special selenium screenshot functions that are only used during development. Such functions have been moved to the [dev_utils](./efootprint/utils/dev_utils) package that only contains modules not used in the project because they are work in progress or dev helper functions.
- Fixed the [convert_to_utc_test](./tests/abstract_modeling_classes/test_explainable_hourly_quantities.py) that had broken because of time change  
 
## [1.1.0] - 2023-10-26

State of project at time of open sourcing.

### Added
Full optimization of recomputation whenever an input or object relationship changes.
