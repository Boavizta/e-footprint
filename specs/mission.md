# Mission — e-footprint

## What e-footprint is

A Python toolkit for modeling the environmental impact of digital services, with a strong focus on **carbon footprint** (CO2-eq) across the full lifecycle of digital infrastructure.

It uses a **declarative modeling approach**: users describe the system (servers, storage, network, devices, usage patterns), and the library automatically computes — and incrementally recomputes — the impact whenever any input changes, with full explainability of the calculation graph.

## Audience

- **Sustainability-aware product teams** sizing the environmental impact of a digital service before, during, or after building it.
- **Industrial users** modeling fleets of deployed devices (IoT, edge) and the web services they depend on.
- **Researchers and consultants** producing eco-design assessments who need a reproducible, transparent calculation.

e-footprint users will probably mainly interact with e-footprint through the **e-footprint-interface** — the Django UI co-developed with the library.

For the broader **communication-target audience map** — peer-credibility community, broader tech population, academics, and the explicitly-deprioritized reporting segment — see [`../communications/strategy.md`](../communications/strategy.md) §2. The user types listed above map to circles 1a (sustainability-aware web product teams), 1b (industrial users), and 2/4 (researchers/consultants).

The library is open-source and hosted within the [Boavizta](https://boavizta.org/) ecosystem.

## Eco-design and feature choices

The project itself is eco-designed and complexity-aware. Prioritize capabilities people actually use
and keep functionality and implementation lean, simple, maintainable and frugal. Before adding a
convenience, weigh its expected frequency and user benefit against the complexity it introduces.
Prefer existing controls or explicit user actions when the extra effort is negligible and avoids
additional coordination. State unverified usage assumptions; rare but consequential correctness needs
still deserve protection.

Code simplicity supports maintenance but does not establish environmental savings. Consider runtime
work, computation, storage and transfers separately when relevant, and ground resource-impact claims
in evidence.

## In scope (today)

- **Lifecycle phases:** manufacturing and usage of servers, storage, network (usage only), end-user devices, and edge devices.
- **Two paradigms:**
  - *Web (demand-driven):* hourly demand → infrastructure footprint.
  - *Edge (deployment-driven):* number of deployed units × per-unit behaviour → fleet footprint.
- **Hierarchical edge fleets** via `EdgeDeviceGroup` with sub-groups and per-component multiplicity.
- **Bridge between paradigms:** `RecurrentServerNeed` lets edge fleets call into web-side jobs.
- **Full explainability:** every calculated value carries its formula and dependency graph; any input change triggers minimal incremental recomputation.
- **JSON serialization:** systems persist to JSON with optional calculated-attribute snapshots; migration handlers cover schema evolution.
- **Auto-generated mkdocs reference** per class, augmented by class-level descriptive metadata.

## Out of scope (today, by deliberate choice)

- Other environmental impact categories (water, rare earth metals, etc.) — planned via Boavizta API integration; parked in `specs/backlog/boavizta-api-multi-impact/`.
- Transportation and end-of-life lifecycle phases — currently considered negligible; reopen if Boavizta data appears.
- i18n; English only.
- Alternative serialization formats (XML, YAML, protobuf).

## Main components

- `efootprint/core/` — modeling primitives (servers, storage, networks, jobs, usage journeys, edge devices).
- `efootprint/abstract_modeling_classes/` — optimization layer (dependency tracking, automatic recomputation, explainability graph).
- `efootprint/builders/` — convenience builders with sensible defaults and external-data integrations (e.g. EcoLogits for LLM workloads).
- `efootprint/api_utils/` — `system_to_json` / `load_system_document` round-trip and version migration.

## Distribution & ecosystem

- **PyPI:** [`efootprint`](https://pypi.org/project/efootprint/).
- **Documentation:** https://boavizta.github.io/e-footprint/
- **Interface:** https://e-footprint.boavizta.org (open-source, separate repo).
- **Use cases:** [e-footprint-modelings](https://github.com/publicissapient-france/e-footprint-modelings).
- **License:** AGPL-3.0.
- **Maintenance:** Vincent Villet (Publicis Sapient), hosted by Boavizta.
