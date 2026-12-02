# Wire `mkdocs build --strict` into CI

**Status:** parked, ready to do.

The SSOT metadata content shipped (`param_descriptions`, docstrings, `tests/test_descriptions.py`),
and `mkdocs build --strict` runs clean locally (verified 2026-07-01). The follow-up was never done:
add the step to `.github/workflows/ci.yml`. No documentation fix is needed first.
