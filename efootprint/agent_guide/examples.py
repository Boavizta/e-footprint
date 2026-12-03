"""Discovery of the reference models installed with the package."""
import json

from efootprint.modeling_examples import HOW_TO_EXAMPLES, INTRODUCTORY_EXAMPLES
from efootprint.narrate import built


def read_example_classes(example) -> frozenset[str]:
    built("agent-guidance#example-discovery:model-classes")
    document = json.loads(example.json_path.read_text())
    return frozenset(name for name in document if name not in {"Sources", "efootprint_version"})


def render_examples() -> str:
    built("agent-guidance#example-discovery:example-paths")
    sections = ["# Packaged examples"]
    for example in (*INTRODUCTORY_EXAMPLES, *HOW_TO_EXAMPLES):
        sections.append(
            f"## {example.name} (`{example.id}`)\n\n"
            f"{example.description}\n\n"
            f"Read with `python -m efootprint.agent_guide {example.id}`.\n\n"
            f"Python source: `{example.source_path.resolve()}`\n\n"
            f"Model JSON: `{example.json_path.resolve()}`\n\n"
            f"Classes: {', '.join(sorted(read_example_classes(example)))}")
    return "\n\n".join(sections) + "\n"
