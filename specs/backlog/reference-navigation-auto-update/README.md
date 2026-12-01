# Optional reference-navigation updater writes the wrong group

Surfaced by the executable-modeling-documentation global review on 30 November 2026.

`docs_sources/doc_utils/generate_object_reference.py:280` and `:284` select `nav[2]`
when `generate_object_reference(automatically_update_yaml=True)` is requested. That
entry is Explanation, so the optional updater targets the wrong navigation group.
The normal documentation build does not enable this option; no current caller does.

The reviewer confirmed the index assumption predates this delivery (present at
`e46e67ad`). It remains unchanged. Before using the optional updater, select the
reference navigation entry by its actual key rather than a positional index and
verify that Explanation is preserved.
