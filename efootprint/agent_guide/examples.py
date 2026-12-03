"""Discovery of the reference models installed with the package."""
from efootprint.narrate import planned


def read_example_classes(example) -> frozenset[str]:
    planned("agent-guidance#example-discovery:model-classes", "Read modeling class names from packaged JSON class blocks without deserializing the model.")
    raise NotImplementedError("planned: agent-guidance#example-discovery")


def render_examples() -> str:
    planned("agent-guidance#example-discovery:example-paths", "List both example registries with absolute paths, reading commands and the classes returned by `read_example_classes`.")
    raise NotImplementedError("planned: agent-guidance#example-discovery")
