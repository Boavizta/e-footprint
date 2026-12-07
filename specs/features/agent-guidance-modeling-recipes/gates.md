# Agent guide modeling recipes — gates

## Standing calls

- The three lots require no user-held validation, evidence, or post-run operation.
- The supervisor ran on GPT-6.2 Sol with high reasoning. The delegated roles use their configured models.

## Found on the way

- A custom `ModelingObject` can attach an `ExplainableObjectDict` with string keys, but calling `.copy()` on one of its `SourceValue` entries raises `AttributeError` because the entry's `id` reads `key.id`. The built-in inputs checked use modeling objects as keys. The ownership lot leaves the string-key behavior in place.

## Leads for the global review

- Check the scalar ownership path in `efootprint/abstract_modeling_classes/modeling_update.py` against the e-commerce tutorial's copied and reopened inputs. Check that the scalar setup in `tests/performance_tests/test_big_system_from_and_to_json_performance.py` preserves what the benchmark measures.
- Check that the packaged guide and website publish the same attribution recipe from `efootprint/documentation/attributing_footprint.md`. Check that the country totals and both inference breakdowns use the same usage-pattern IDs.
- Check the shared fixed Boavizta response in `tests/test_modeling_examples.py` across the export test, notebook tests and publication narrative. Check that the e-commerce tutorial and its derived guides keep the shared assumption in scope.
