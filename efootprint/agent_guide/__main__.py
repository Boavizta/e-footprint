"""Print installed modeling guidance or look up an example, class or topic."""
import argparse
import difflib
import sys

from efootprint.agent_guide.examples import render_examples
from efootprint.agent_guide.guide import render_guide
from efootprint.agent_guide.reference import LOOKUP_CLASSES, render_class_reference, render_lookup_links
from efootprint.agent_guide.topics import DOC_TOPICS, read_topic
from efootprint.narrate import built, narrate


def main(argv=None) -> int:
    built("agent-guidance#command:dispatch")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name", nargs="?", help="examples, a class name or a topic name; omit for the modeling guide")
    name = parser.parse_args(argv).name
    if name is None:
        output = render_guide()
    elif name == "examples":
        built("agent-guidance#command:catalogue-links")
        output = render_lookup_links(render_examples())
    elif name in LOOKUP_CLASSES:
        narrate("The requested class name **resolves to its class** in the documentation lookup set.", step="class-metadata:resolve-class")
        output = render_class_reference(LOOKUP_CLASSES[name])
    elif name in DOC_TOPICS:
        output = read_topic(name)
    else:
        names = ["examples", *LOOKUP_CLASSES, *DOC_TOPICS]
        names.sort(key=lambda candidate: (-difflib.SequenceMatcher(None, name, candidate).ratio(), candidate))
        print(f"Unknown lookup {name!r}. Available names, closest first:\n" + "\n".join(names), file=sys.stderr)
        return 2
    print(output, end="" if output.endswith("\n") else "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
