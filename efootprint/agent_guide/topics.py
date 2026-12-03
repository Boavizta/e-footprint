"""Canonical documentation packaged with the library."""
from efootprint.agent_guide.reference import render_lookup_links
from efootprint.narrate import planned


# @planned agent-guidance#canonical-topics Derive scenario lookups from the existing tutorial and guide registries and register packaged explanation pages with their website paths.


def read_topic(name: str, *, target: str = "command") -> str:
    planned("agent-guidance#canonical-topics:topic-text", "Read the packaged explanation or scenario reading and apply `render_lookup_links` to its prose.")
    raise NotImplementedError("planned: agent-guidance#canonical-topics")
