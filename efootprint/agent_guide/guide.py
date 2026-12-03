"""The reading order of the installed-version modeling guide."""
from pathlib import Path

from efootprint.agent_guide.reference import LOOKUP_CLASSES, render_lookup_links
from efootprint.agent_guide.topics import DOC_TOPICS, SCENARIO_TOPICS, read_topic
from efootprint.narrate import built


def read_bug_report_checklist() -> str:
    built("agent-guidance#bug-reporting:read-checklist")
    template = Path(__file__).resolve().parents[1] / "documentation" / "bug_report.md"
    if not template.is_file():
        template = Path(__file__).resolve().parents[2] / ".github" / "ISSUE_TEMPLATE" / "bug_report.md"
    text = template.read_text()
    return text.split("<!-- efootprint:bug-report-checklist", 1)[1].split("-->", 1)[0].strip()


def render_guide(*, target: str = "command") -> str:
    built("agent-guidance#guide-assembly:default-guide")
    purpose = read_topic("why_efootprint", target=target)
    purpose = purpose.split("<!-- efootprint:purpose -->", 1)[1].split("<!-- /efootprint:purpose -->", 1)[0].strip()
    sections = ["# Modeling with e-footprint", purpose]
    sections.extend(read_topic(name, target=target).strip() for name in (
        "efootprint_scope", "methodology", "modeling_with_ai", "web_vs_edge", "modeling_from_python",
    ))
    builders = (
        "ExplainableHourlyQuantitiesFromFormInputs", "ExplainableRecurrentQuantitiesFromConstant",
        "ExplainableRecurrentQuantitiesFromWeeklyPattern",
    )
    sections.append("## Timeseries builder inputs\n\n" + render_lookup_links(
        "\n".join("- {class:" + name + "}" for name in builders), target=target))
    sections.append(read_topic("ecommerce", target=target).strip())
    sections.append("## Further reading and examples\n\n" + render_lookup_links("\n".join(
        f"- {entry.name}. {{doc:{name}}}" for name, entry in SCENARIO_TOPICS.items()), target=target))
    sections.append("## Topic lookups\n\n" + render_lookup_links("\n".join(
        "- {doc:" + name + "}" for name in DOC_TOPICS if name not in SCENARIO_TOPICS), target=target))
    sections.append("## Class lookups\n\n" + render_lookup_links("\n".join(
        "- {class:" + name + "}" for name in LOOKUP_CLASSES), target=target))
    built("agent-guidance#bug-reporting:guide-checklist")
    sections.append("## Reporting a suspected bug\n\n" + read_bug_report_checklist())
    return "\n\n".join(sections) + "\n"
