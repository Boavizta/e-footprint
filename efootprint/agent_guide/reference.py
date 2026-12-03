"""Class-reference formatting and lookup links without constructing example objects."""
import inspect
import re
from urllib.parse import unquote, urlsplit

from efootprint.abstract_modeling_classes.explainable_object_base_class import ExplainableObject, Source
from efootprint.abstract_modeling_classes.reactive_core import computed_slots
from efootprint.abstract_modeling_classes.source_objects import (
    SourceHourlyValues, SourceObject, SourceRecurrentValues, SourceTimezone, SourceValue,
)
from efootprint.agent_guide.examples import read_example_classes
from efootprint.agent_guide.topics import DOC_TOPICS
from efootprint.all_classes_in_order import ALL_EFOOTPRINT_CLASSES_DICT
from efootprint.builders.timeseries import (
    ExplainableHourlyQuantitiesFromFormInputs,
    ExplainableRecurrentQuantitiesFromConstant,
    ExplainableRecurrentQuantitiesFromWeeklyPattern,
)
from efootprint.modeling_examples import HOW_TO_EXAMPLES, HOW_TO_GUIDES, INTRODUCTORY_EXAMPLES
from efootprint.narrate import built, narrate
from efootprint.utils.placeholder_resolver import resolve_placeholders
from efootprint.utils.tools import get_init_signature_params


LOOKUP_CLASSES = {
    **ALL_EFOOTPRINT_CLASSES_DICT,
    **{cls.__name__: cls for cls in (
        Source, SourceObject, SourceTimezone, SourceValue, SourceHourlyValues, SourceRecurrentValues,
        ExplainableHourlyQuantitiesFromFormInputs, ExplainableRecurrentQuantitiesFromConstant,
        ExplainableRecurrentQuantitiesFromWeeklyPattern,
    )},
}
PUBLIC_DOCUMENTATION = "https://boavizta.github.io/e-footprint/"
_CODE_BLOCK = re.compile(r"(^[ \t]{0,3}(?P<fence>`{3,}|~{3,})[^\n]*\n.*?^[ \t]{0,3}(?P=fence)[ \t]*$)",
                         re.MULTILINE | re.DOTALL)
_MARKDOWN_LINK = re.compile(r"(?<!!)\[(?P<label>[^\]]+)\]\((?P<url><[^>\n]+>|[^)\s]+)\)")


def render_lookup_links(text: str, *, target: str = "command") -> str:
    built("agent-guidance#class-reference:lookup-links")
    if target not in {"command", "website"}:
        raise ValueError(f"Unknown reference target {target!r}")
    topic_for_page = {path.removesuffix(".md"): name for name, path in DOC_TOPICS.items()}

    def destination(label, name, section="", *, is_class=False):
        if target == "website":
            page = f"{name}.md" if is_class else DOC_TOPICS[name]
            return f"[{label}]({page}{'#' + section if section else ''})"
        command = f"`python -m efootprint.agent_guide {name}`"
        context = f", section `{section}`" if section else ""
        return f"{label} ({command}{context})"

    def class_link(name):
        if name not in LOOKUP_CLASSES:
            raise ValueError(f"Unknown class lookup {name!r}")
        return destination(name, name, is_class=True)

    def member_link(member):
        name, section = member.split(".", 1)
        if name not in LOOKUP_CLASSES:
            raise ValueError(f"Unknown class lookup {name!r}")
        return destination(member, name, section, is_class=True)

    def topic_link(name):
        if name not in DOC_TOPICS:
            raise ValueError(f"Unknown topic lookup {name!r}")
        return destination(name, name)

    def markdown_link(match):
        label = match["label"]
        original = match["url"].strip("<>")
        url = urlsplit(original)
        if original.startswith(PUBLIC_DOCUMENTATION):
            path = unquote(url.path.removeprefix("/e-footprint/")).rstrip("/")
        elif not url.scheme and not url.netloc and url.path.endswith(".md"):
            path = unquote(url.path).removeprefix("./").removesuffix(".md")
        else:
            return match[0]
        if path in LOOKUP_CLASSES:
            return destination(label, path, url.fragment, is_class=True)
        if path in topic_for_page:
            return destination(label, topic_for_page[path], url.fragment)
        if target == "website":
            return match[0]
        website = f"{PUBLIC_DOCUMENTATION}{path}/"
        if url.query:
            website += f"?{url.query}"
        if url.fragment:
            website += f"#{url.fragment}"
        return f"[{label}]({website})"

    handlers = {"class": class_link, "param": member_link, "calc": member_link, "doc": topic_link}
    blocks = []
    cursor = 0
    for match in _CODE_BLOCK.finditer(text):
        prose = resolve_placeholders(text[cursor:match.start()], handlers)
        blocks.extend((_MARKDOWN_LINK.sub(markdown_link, prose), match[0]))
        cursor = match.end()
    prose = resolve_placeholders(text[cursor:], handlers)
    blocks.append(_MARKDOWN_LINK.sub(markdown_link, prose))
    return "".join(blocks)


def _format_value(value):
    if isinstance(value, ExplainableObject):
        return str(value.value)
    if isinstance(value, Source):
        return value.name
    return repr(value)


def _render_description(description, *, target, depth=0):
    if isinstance(description, str):
        return render_lookup_links(inspect.cleandoc(description), target=target)
    lines = []
    for name, child in description.items():
        prefix = "    " * depth
        if isinstance(child, dict):
            summary = render_lookup_links(child.get("items", ""), target=target)
            lines.append(f"{prefix}- `{name}`{'. ' + summary if summary else ''}")
            fields = {key: value for key, value in child.items() if key != "items"}
            lines.append(_render_description(fields, target=target, depth=depth + 1))
        else:
            lines.append(f"{prefix}- `{name}`. {render_lookup_links(child, target=target)}")
    return "\n".join(lines)


def class_reference_metadata(cls, *, target="command"):
    """Return shared rendered class fields for the command and website template."""
    descriptions = {}
    for parent in reversed(cls.__mro__):
        descriptions.update(parent.__dict__.get("param_descriptions", {}))
    params = []
    defaults = getattr(cls, "default_values", {})
    if not isinstance(defaults, dict):
        defaults = {}
    for name, parameter in get_init_signature_params(cls).items():
        if name == "self" or parameter.kind in (parameter.VAR_POSITIONAL, parameter.VAR_KEYWORD):
            continue
        body = []
        if name in descriptions:
            body.append(_render_description(descriptions[name], target=target))
        if parameter.annotation is not inspect.Parameter.empty:
            body.append(f"Type: `{inspect.formatannotation(parameter.annotation)}`.")
        if parameter.default is not inspect.Parameter.empty:
            body.append(f"Constructor default: `{_format_value(parameter.default)}`.")
        if name in defaults:
            body.append(f"Default with `from_defaults()`: `{_format_value(defaults[name])}`.")
        choices = getattr(cls, "list_values", {}).get(name)
        if choices is not None:
            body.append("Allowed values: " + ", ".join(f"`{_format_value(value)}`" for value in choices) + ".")
        conditional = getattr(cls, "conditional_list_values", {}).get(name)
        if conditional is not None:
            body.append(f"Choices depend on `{conditional['depends_on']}`.")
            for controller, values in conditional["conditional_list_values"].items():
                rendered = ", ".join(f"`{_format_value(value)}`" for value in values)
                body.append(f"- `{_format_value(controller)}`: {rendered or 'no permitted values'}")
        params.append(f"### {name}\n\n" + "\n\n".join(body))
    metadata = {field: render_lookup_links(inspect.cleandoc(getattr(cls, field, "") or ""), target=target)
                for field in ("disambiguation", "interactions", "pitfalls")}
    metadata.update({
        "class": cls.__name__,
        "class_description": render_lookup_links(inspect.getdoc(cls) or "", target=target),
        "params": params,
        "calculated_attrs": {name: render_lookup_links(inspect.cleandoc(slot.__doc__ or ""), target=target)
                             for name, slot in computed_slots(cls).items()},
    })
    return metadata


def render_class_reference(cls) -> str:
    built("agent-guidance#class-reference:reference-text")
    narrate("The class supplies its **inherited descriptions, inputs, defaults and computed docstrings** without constructing an example.", step="class-metadata:read-metadata")
    metadata = class_reference_metadata(cls)
    narrate("The reference **formats that metadata for the command**, with lookup commands for linked classes and topics.", step="class-metadata:format-reference")
    sections = [f"# {cls.__name__}", metadata["class_description"]]
    for field, heading in (("disambiguation", "When to use this class"),
                           ("interactions", "Usage from Python"), ("pitfalls", "Common pitfalls")):
        if metadata[field]:
            sections.append(f"## {heading}\n\n{metadata[field]}")
    sections.append("## Params\n\n" + "\n\n".join(metadata["params"]))
    if metadata["calculated_attrs"]:
        sections.append("## Calculated attributes\n\n" + "\n\n".join(
            f"### {name}\n\n{description}" for name, description in metadata["calculated_attrs"].items()))
    built("agent-guidance#class-reference:class-examples")
    scenarios = {example.id: example for example in (*INTRODUCTORY_EXAMPLES, *HOW_TO_EXAMPLES)}
    readings = [entry for entry in (*INTRODUCTORY_EXAMPLES, *HOW_TO_GUIDES)
                if cls.__name__ in read_example_classes(scenarios[getattr(entry, "example_id", entry.id)])]
    explained, other = [], []
    for entry in readings:
        prose = _CODE_BLOCK.sub("", entry.reading_path.read_text())
        (explained if re.search(rf"\b{re.escape(cls.__name__)}\b", prose) else other).append(entry)
    if readings:
        sections.append("## Examples\n\n" + "\n".join(
            f"- {entry.name} (`python -m efootprint.agent_guide {entry.id}`)" for entry in (*explained, *other)))
    return "\n\n".join(section for section in sections if section) + "\n"
