"""Passive catalogue and JSON loaders for packaged modeling examples.

Each scenario has a canonical sequential percent-cell Python source, a generated
plot-free Markdown reading and an inputs-only JSON baseline. Listing metadata or
reading those files does not import authoring code or require notebook tooling.
Conversion and baseline regeneration are explicit development actions; generation
is explained by the documentation-publication narrative.
"""
from efootprint.modeling_examples.how_to.registry import (
    HOW_TO_GUIDES,
    HOW_TO_EXAMPLES,
    HowToGuide,
    HowToExample,
)
from efootprint.modeling_examples.introductory.registry import (
    INTRODUCTORY_EXAMPLES,
    IntroductoryExample,
)


def list_how_to_examples() -> list[HowToExample]:
    """Return the registered how-to examples with their metadata."""
    return list(HOW_TO_EXAMPLES)


def list_how_to_guides() -> list[HowToGuide]:
    """Return the how-to documentation guides with the example id each one walks through."""
    return list(HOW_TO_GUIDES)


def get_example(example_id: str) -> HowToExample:
    for example in HOW_TO_EXAMPLES:
        if example.id == example_id:
            return example
    raise KeyError(example_id)


def list_introductory_examples() -> list[IntroductoryExample]:
    """Return library-owned introductory examples with their metadata."""
    return list(INTRODUCTORY_EXAMPLES)


def get_introductory_example(example_id: str) -> IntroductoryExample:
    for example in INTRODUCTORY_EXAMPLES:
        if example.id == example_id:
            return example
    raise KeyError(example_id)


def load_example_system(example_id: str):
    import json
    from efootprint.api_utils.json_to_system import load_system
    example = get_example(example_id)
    with open(example.json_path) as f:
        return load_system(json.load(f))


def load_introductory_example_system(example_id: str):
    import json
    from efootprint.api_utils.json_to_system import load_system
    example = get_introductory_example(example_id)
    with open(example.json_path) as f:
        return load_system(json.load(f))
