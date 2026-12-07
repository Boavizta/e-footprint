"""Canonical documentation packaged with the library."""
from pathlib import Path

from efootprint.modeling_examples import HOW_TO_GUIDES, INTRODUCTORY_EXAMPLES


DOCUMENTATION = Path(__file__).resolve().parents[1] / "documentation"
EXPLANATION_TOPICS = (
    "why_efootprint", "efootprint_scope", "methodology", "web_vs_edge",
    # @planned agent-guidance-modeling-recipes#country-and-job-totals Build a runnable two-country model with a web job and a hosted inference job.

    # @planned agent-guidance-modeling-recipes#country-and-job-totals Show period totals by usage pattern and job, then read the job links for one country by lifecycle phase.

    # @planned agent-guidance-modeling-recipes#inference-sources Group one country's hosted inference matrix rows by physical source ID and lifecycle phase in a separate result.

    # @planned agent-guidance-modeling-recipes#inference-sources Sum live attribution atom values by source and phase for the same country and inference job.
    "attributing_footprint",
    "hardware_edge_index", "usage_edge_index", "serverless_modeling",
    # @planned agent-guidance-modeling-recipes#reuse-assumptions Assign a copy of a country's existing electricity carbon intensity as a server input.

    # @planned agent-guidance-modeling-recipes#reuse-assumptions Wrap the same lifespan assumption in a fresh SourceValue for each device.
    "modeling_from_python", "modeling_with_ai",
)
SCENARIO_TOPICS = {entry.id: entry for entry in (*INTRODUCTORY_EXAMPLES, *HOW_TO_GUIDES)}
DOC_TOPICS = {name: f"{name}.md" for name in EXPLANATION_TOPICS}
DOC_TOPICS.update({name: entry.doc_path for name, entry in SCENARIO_TOPICS.items()})
TOPIC_PATHS = {name: DOCUMENTATION / f"{name}.md" for name in EXPLANATION_TOPICS}
TOPIC_PATHS.update({name: entry.reading_path for name, entry in SCENARIO_TOPICS.items()})


def read_topic(name: str, *, target: str = "command") -> str:
    from efootprint.agent_guide.reference import render_lookup_links

    return render_lookup_links(TOPIC_PATHS[name].read_text(), target=target)
