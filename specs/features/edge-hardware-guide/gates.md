# Edge hardware guide — gates (for the user, after the run)

## Standing calls

- The library packages the smart-building example locally. The public picker follows the companion [interface catalogue release gate](../../backlog/interface-example-catalogue/README.md).
- The supervisor ran on GPT-6.2 Sol with high reasoning effort. The repository pins GPT-6.1 Sol with high reasoning effort for this role.

## Post-run operations

1. Complete the companion interface catalogue change before releasing a combined build. Confirm that the picker lists Smart building once with the how-to examples, that its guide opens, and that loading the card opens the packaged model of 40 buildings.

## Leads for the global review

### publish-guide

- `tests/test_example_presentations.py` checks the guide’s interface link and the converted IoT backlinks.
- `docs_sources/doc_utils/generate_object_reference.py` needs to preserve the guide origins for eleven classes when the synthetic reference examples are removed.
- `efootprint/modeling_examples/how_to/smart_building.json` is the package model used by the installed catalogue and reference generator.

### switch-class-references

- `docs_sources/doc_utils/generate_object_reference.py` preserves first exact-class origins. The regenerated site needs to retain the eleven smart-building guide links.
- `tests/test_documentation_generation.py` covers reference generation and link content. The strict documentation build exercises production graph output.
