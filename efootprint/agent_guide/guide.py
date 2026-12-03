"""The reading order of the installed-version modeling guide."""
from efootprint.agent_guide.topics import read_topic
from efootprint.narrate import planned


def render_guide(*, target: str = "command") -> str:
    planned("agent-guidance#guide-assembly:default-guide", "Use `read_topic` to assemble selected canonical sections, the entire e-commerce reading and catalogue-derived lookup links.")
    raise NotImplementedError("planned: agent-guidance#guide-assembly")
