# @planned agent-guidance#canonical-topics Resolve registered topic paths from packaged documentation and import the shared registry.

"""Completeness checks for SSOT description metadata on every concrete class.

These tests enforce the contract defined in
``e-footprint-interface/specs/features/tutorial-and-documentation/01-single-source-of-truth.md``:

1. Every concrete class has a non-empty ``__doc__``.
2. ``param_descriptions`` is defined on the class itself and its keys exactly
   cover the ``__init__`` params minus ``self`` and ``name``.
3. Every computed attribute getter has a non-empty docstring.
4. If ``param_interactions`` is defined, its keys are a subset of
   ``param_descriptions`` keys.
5. Every ``{kind:target}`` placeholder in any description string resolves:
   ``class:X`` → ``X`` is in ``ALL_EFOOTPRINT_CLASSES_DICT``;
   ``param:X.y`` → ``y`` is a ``__init__`` param of ``X`` (excluding ``self``);
   ``calc:X.y`` → ``y`` is a computed attribute of ``X``; ``doc:...`` is
   accepted (validated by the mkdocs build).
6. ``{ui:...}`` and any unknown kind in library strings is a hard failure.
"""
import re
from pathlib import Path
from typing import Iterable, List, Tuple

import pytest

from docs_sources.doc_utils.doc_topic_registry import DOC_TOPICS
from efootprint.all_classes_in_order import (
    ALL_EFOOTPRINT_CLASSES, ALL_EFOOTPRINT_CLASSES_DICT)
from efootprint.builders.timeseries import (
    ExplainableHourlyQuantitiesFromFormInputs,
    ExplainableRecurrentQuantitiesFromConstant,
    ExplainableRecurrentQuantitiesFromWeeklyPattern,
)
from efootprint.utils.placeholder_resolver import extract_placeholders
from efootprint.utils.tools import get_init_signature_params

MKDOCS_SOURCEFILES = (
    Path(__file__).resolve().parent.parent / "docs_sources" / "mkdocs_sourcefiles")
_TOPIC_KEY_PATTERN = re.compile(r"^[a-zA-Z][a-zA-Z0-9_]*$")


ALLOWED_LIBRARY_KINDS = {"class", "param", "calc", "doc"}
OPTIONAL_STRING_ATTRS = ("disambiguation", "pitfalls", "interactions")
TIMESERIES_BUILDERS = (
    ExplainableHourlyQuantitiesFromFormInputs,
    ExplainableRecurrentQuantitiesFromConstant,
    ExplainableRecurrentQuantitiesFromWeeklyPattern,
)


def _expected_param_keys(cls) -> List[str]:
    """Return the ``__init__`` param names that ``param_descriptions`` must cover. Varargs are not
    user-facing params (a mixin without its own ``__init__`` resolves to ``object.__init__``'s
    ``*args, **kwargs``)."""
    return [name for name, param in get_init_signature_params(cls).items()
            if name not in {"self", "name"} and param.kind not in (param.VAR_POSITIONAL, param.VAR_KEYWORD)]


def _own_class_attr(cls, name):
    """Return ``cls.__dict__[name]`` without walking the MRO; ``None`` if absent."""
    return cls.__dict__.get(name)


def _calculated_attribute_names(cls) -> List[str]:
    """User-facing calculated attributes declared on ``cls`` (or inherited)."""
    from efootprint.abstract_modeling_classes.reactive_core import computed_slots
    return list(computed_slots(cls))


def _collect_description_strings(cls) -> List[Tuple[str, str]]:
    """All description strings owned by ``cls``, paired with a source label.

    The source label is what the test surfaces on failure so an author can find
    the exact string to fix.
    """
    items: List[Tuple[str, str]] = []

    if cls.__doc__:
        items.append((f"{cls.__name__}.__doc__", cls.__doc__))

    pd = _own_class_attr(cls, "param_descriptions") or {}
    pending = [(f"{cls.__name__}.param_descriptions[{key!r}]", value) for key, value in pd.items()]
    while pending:
        path, value = pending.pop()
        if isinstance(value, dict):
            pending.extend((f"{path}[{key!r}]", child) for key, child in value.items())
        else:
            items.append((path, value))

    for attr in OPTIONAL_STRING_ATTRS:
        value = _own_class_attr(cls, attr)
        if value:
            items.append((f"{cls.__name__}.{attr}", value))

    pi = _own_class_attr(cls, "param_interactions") or {}
    for key, value in pi.items():
        items.append((f"{cls.__name__}.param_interactions[{key!r}]", value))

    from efootprint.abstract_modeling_classes.reactive_core import computed_slots
    for attr, descriptor in computed_slots(cls).items():
        if descriptor.__doc__:
            items.append((f"{cls.__name__}.{attr} getter __doc__", descriptor.__doc__))

    return items


def _validate_placeholder(kind: str, target: str) -> Iterable[str]:
    """Yield error messages for a single ``{kind:target}`` token. Empty if valid."""
    if kind == "ui":
        yield f"forbidden kind 'ui' (interface-only) in library string"
        return
    if kind not in ALLOWED_LIBRARY_KINDS:
        yield f"unknown placeholder kind {kind!r}"
        return
    if kind == "doc":
        if target not in DOC_TOPICS:
            yield (f"{{doc:{target}}} is not registered in DOC_TOPICS "
                   f"(docs_sources/doc_utils/doc_topic_registry.py)")
        return
    if kind == "class":
        if target not in ALL_EFOOTPRINT_CLASSES_DICT:
            yield f"{{class:{target}}} does not match any e-footprint class"
        return
    if kind in ("param", "calc"):
        if "." not in target:
            yield f"{{{kind}:{target}}} must have the form '<Class>.<member>'"
            return
        class_name, member = target.split(".", 1)
        cls = ALL_EFOOTPRINT_CLASSES_DICT.get(class_name)
        if cls is None:
            yield f"{{{kind}:{target}}} references unknown class {class_name!r}"
            return
        if kind == "param":
            params = [p for p in get_init_signature_params(cls) if p != "self"]
            if member not in params:
                yield f"{{param:{target}}} is not in __init__ of {class_name}"
        else:  # calc
            from efootprint.abstract_modeling_classes.reactive_core import computed_slots
            if member not in computed_slots(cls):
                yield f"{{calc:{target}}} is not a computed attribute of {class_name}"


# Parametrize once — pytest uses ids for readable failure output.
_class_params = pytest.mark.parametrize(
    "cls", ALL_EFOOTPRINT_CLASSES, ids=lambda c: c.__name__)


def _classes_for_param_descriptions_test():
    """Concrete classes plus abstract bases that have user-facing __init__ params.

    Abstract bases without user-facing params (e.g. ``ModelingObject``) are skipped
    because there's nothing to document.
    """
    classes = [*ALL_EFOOTPRINT_CLASSES, *TIMESERIES_BUILDERS]
    seen = set(classes)
    for concrete in ALL_EFOOTPRINT_CLASSES:
        for cls in concrete.__mro__:
            if cls in seen or cls is object:
                continue
            if not _expected_param_keys(cls):
                continue
            classes.append(cls)
            seen.add(cls)
    return classes


_param_descriptions_class_params = pytest.mark.parametrize(
    "cls", _classes_for_param_descriptions_test(), ids=lambda c: c.__name__)


@_class_params
def test_class_has_docstring(cls):
    assert cls.__doc__ and cls.__doc__.strip(), (
        f"{cls.__name__} has no class docstring")


@_param_descriptions_class_params
def test_param_descriptions_cover_init_params(cls):
    pd = _own_class_attr(cls, "param_descriptions")
    assert pd is not None, (
        f"{cls.__name__} has no own param_descriptions dict (must be defined on "
        f"the concrete class, not inherited)")
    assert isinstance(pd, dict), f"{cls.__name__}.param_descriptions must be a dict"

    expected = set(_expected_param_keys(cls))
    actual = set(pd.keys())
    missing = expected - actual
    extra = actual - expected
    assert not missing and not extra, (
        f"{cls.__name__}.param_descriptions key mismatch.\n"
        f"  missing: {sorted(missing) or 'none'}\n"
        f"  extra:   {sorted(extra) or 'none'}")
    for key, value in pd.items():
        path = f"{cls.__name__}.param_descriptions[{key!r}]"
        if key == "form_inputs":
            assert isinstance(value, dict) and value, f"{path} must be a non-empty dict"
            pending = [(path, value)]
            while pending:
                field_path, field_value = pending.pop()
                if isinstance(field_value, dict):
                    assert field_value, f"{field_path} must be a non-empty dict"
                    pending.extend((f"{field_path}[{name!r}]", child) for name, child in field_value.items())
                else:
                    assert isinstance(field_value, str) and field_value.strip(), (
                        f"{field_path} must be a non-empty string")
        else:
            assert isinstance(value, str) and value.strip(), f"{path} must be a non-empty string"


@_class_params
def test_computed_attribute_getters_have_docstrings(cls):
    from efootprint.abstract_modeling_classes.reactive_core import computed_slots
    missing = []
    for attr, descriptor in computed_slots(cls).items():
        if not (descriptor.__doc__ and descriptor.__doc__.strip()):
            missing.append(f"{attr} getter has no docstring on {cls.__name__}")
    assert not missing, "\n".join(missing)


@_class_params
def test_param_interactions_keys_subset(cls):
    pi = _own_class_attr(cls, "param_interactions")
    if pi is None:
        return
    pd = _own_class_attr(cls, "param_descriptions") or {}
    extra = set(pi.keys()) - set(pd.keys())
    assert not extra, (
        f"{cls.__name__}.param_interactions has keys not in param_descriptions: "
        f"{sorted(extra)}")


@pytest.mark.parametrize("cls", [*ALL_EFOOTPRINT_CLASSES, *TIMESERIES_BUILDERS], ids=lambda cls: cls.__name__)
def test_placeholders_resolve(cls):
    errors: List[str] = []
    for source, text in _collect_description_strings(cls):
        for kind, target in extract_placeholders(text):
            for problem in _validate_placeholder(kind, target):
                errors.append(f"{source}: {problem}")
    assert not errors, "\n".join(errors)


def test_doc_topics_keys_are_well_formed():
    bad = [k for k in DOC_TOPICS if not _TOPIC_KEY_PATTERN.match(k)]
    assert not bad, f"DOC_TOPICS keys must match [A-Za-z_][A-Za-z0-9_]*: {bad}"


def test_doc_topics_point_at_existing_files():
    missing = [(k, v) for k, v in DOC_TOPICS.items()
               if not (MKDOCS_SOURCEFILES / v).is_file()]
    assert not missing, (
        f"DOC_TOPICS entries point at files that do not exist under "
        f"{MKDOCS_SOURCEFILES}: {missing}")
