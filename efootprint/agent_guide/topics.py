"""Canonical documentation packaged with the library."""
from pathlib import Path

from efootprint.modeling_examples import HOW_TO_GUIDES, INTRODUCTORY_EXAMPLES
from efootprint.narrate import built


DOCUMENTATION = Path(__file__).resolve().parents[1] / "documentation"
EXPLANATION_TOPICS = (
    "why_efootprint", "efootprint_scope", "methodology", "web_vs_edge", "attributing_footprint",
    "hardware_edge_index", "usage_edge_index", "serverless_modeling", "modeling_from_python", "modeling_with_ai",
)
SCENARIO_TOPICS = {entry.id: entry for entry in (*INTRODUCTORY_EXAMPLES, *HOW_TO_GUIDES)}
DOC_TOPICS = {name: f"{name}.md" for name in EXPLANATION_TOPICS}
DOC_TOPICS.update({name: entry.doc_path for name, entry in SCENARIO_TOPICS.items()})
TOPIC_PATHS = {name: DOCUMENTATION / f"{name}.md" for name in EXPLANATION_TOPICS}
TOPIC_PATHS.update({name: entry.reading_path for name, entry in SCENARIO_TOPICS.items()})


def read_topic(name: str, *, target: str = "command") -> str:
    built("agent-guidance#canonical-topics:topic-text")
    from efootprint.agent_guide.reference import render_lookup_links

    return render_lookup_links(TOPIC_PATHS[name].read_text(), target=target)
