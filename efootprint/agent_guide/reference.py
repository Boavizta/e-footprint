"""Command class-reference formatting and lookup links, independent of example instances and visualization packages."""
from efootprint.agent_guide.examples import read_example_classes
from efootprint.narrate import narrate, planned


# @planned agent-guidance#class-reference Build documentation lookup names from ALL_EFOOTPRINT_CLASSES_DICT plus Source, source-value wrappers and documented timeseries builders, leaving modeling registries unchanged.


def render_lookup_links(text: str, *, target: str = "command") -> str:
    planned("agent-guidance#class-reference:lookup-links", "Resolve placeholders, relative Markdown links and public documentation URLs as installed lookups or website links, leaving code blocks untouched.")
    raise NotImplementedError("planned: agent-guidance#class-reference")


def render_class_reference(cls) -> str:
    narrate.planned("class-metadata:read-metadata", "The class supplies its **inherited descriptions, inputs, defaults and computed docstrings** without constructing an example.", changes=("agent-guidance#class-reference:reference-text",))
    narrate.planned("class-metadata:format-reference", "The reference **formats that metadata for the command**, with lookup commands for linked classes and topics.", changes=("agent-guidance#class-reference:reference-text", "agent-guidance#class-reference:lookup-links"))
    planned("agent-guidance#class-reference:reference-text", "Render inherited metadata, including computed docstrings and nested form inputs, through `render_lookup_links` without constructing objects.")
    planned("agent-guidance#class-reference:class-examples", "Use `read_example_classes` to link readings that explain the class ahead of other readings for models that build it.")
    raise NotImplementedError("planned: agent-guidance#class-reference")
