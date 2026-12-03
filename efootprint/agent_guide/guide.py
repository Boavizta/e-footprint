"""The reading order of the installed-version modeling guide."""
from efootprint.agent_guide.topics import read_topic
from efootprint.narrate import planned


def read_bug_report_checklist() -> str:
    planned("agent-guidance#bug-reporting:read-checklist", "Read the marked checklist from the packaged GitHub template, using its source path in an editable checkout.")
    raise NotImplementedError("planned: agent-guidance#bug-reporting")


def render_guide(*, target: str = "command") -> str:
    planned("agent-guidance#guide-assembly:default-guide", "Use `read_topic` to assemble selected canonical sections, the entire e-commerce reading and catalogue-derived lookup links.")
    planned("agent-guidance#bug-reporting:guide-checklist", "Include the text from `read_bug_report_checklist` in the default guide for both the command and website.")
    raise NotImplementedError("planned: agent-guidance#guide-assembly")
