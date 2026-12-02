# Edge hardware guide — gates (for the user, after the run)

## Standing calls

- The library packages the smart-building example locally. The public picker follows the companion [interface catalogue release gate](../../backlog/interface-example-catalogue/README.md).
- The supervisor ran on GPT-6.2 Sol with high reasoning effort. The repository pins GPT-6.1 Sol with high reasoning effort for this role.

## Post-run operations

1. Complete the companion interface catalogue change before releasing a combined build. Confirm that the picker lists Smart building once with the how-to examples, that its guide opens, and that loading the card opens the packaged model of 40 buildings.

## Leads for the global review

### publish-guide

- ~~`tests/test_example_presentations.py` checks the guide’s interface link and the converted IoT backlinks.~~ Global review confirmed both assertions are present.
- ~~`docs_sources/doc_utils/generate_object_reference.py` needs to preserve the guide origins for eleven classes when the synthetic reference examples are removed.~~ The selector returned all eleven with the smart-building guide as their origin.
- ~~`efootprint/modeling_examples/how_to/smart_building.json` is the package model used by the installed catalogue and reference generator.~~ The global review loaded the packaged model and verified its presentation metadata.

### switch-class-references

- ~~`docs_sources/doc_utils/generate_object_reference.py` preserves first exact-class origins. The regenerated site needs to retain the eleven smart-building guide links.~~ Global review confirmed the selector and link targets. The final gate checks the generated site.
- ~~`tests/test_documentation_generation.py` covers reference generation and link content.~~ Global review confirmed the assertions survive the graph-file optimization in `722dfce5`.


## End-of-run gate

- `MPLBACKEND=Agg poetry run pytest` passed with 1,889 passed and 25 skipped.
- `MPLBACKEND=Agg poetry run python -m docs_sources.doc_utils.main` and `poetry run mkdocs build --strict` passed. The sandboxed regeneration could not start a local Jupyter kernel. The run with local sockets enabled produced the guide, calculation graphs, and all eleven reference links to the guide. It also logged two existing warnings about empty `service_total_job_volumes` attributes for BoaviztaCloudServer and GPUServer.

## Spend

```text
Usage snapshot: 335 requests · USD API-equivalent (tokens only) · rates 2026-12-01
Known subtotal: 4.9837; unpriced: 11; unattributed: 0
Known tokens: input 1,090,390; cached 32,912,512; write 0; output 60,190
Coverage: 0 source errors; 0 registered intervals missing measurements. Standard mode assumed for 335 requests.
  implementer: 2.1438 (follow-up 0.0000); 101 requests; gpt-6.1-sol; effort medium
  light: 0.0741 (follow-up 0.0000); 48 requests; gpt-6-luna; effort medium
  reviewer: 0.9378 (follow-up 0.1492); 33 requests; gpt-6.1-sol; effort high
  reviewer-global: 0.3224 (follow-up 0.0000); 8 requests; gpt-6.1-sol; effort high
  subagent: 0.0000 (follow-up 0.0000); 11 requests; codex-auto-review; effort low
  supervisor: 1.5055 (follow-up 0.0000); 134 requests; gpt-6.2-sol; effort high
  e-footprint/edge-hardware-guide run A task 1: 1.7859; attempts 1; active 9.6 min
  e-footprint/edge-hardware-guide run A task 2: 1.2958; attempts 1; active 5.7 min
Unassigned-to-task overhead: 1.9020. No inference about completed-task quality or subscription limits.
  Unpriced: codex-auto-review: unknown model (11 requests)
```

The checkout’s shared ledger was read-only, so this snapshot used a temporary local ledger.
