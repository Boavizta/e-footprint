"""Planned command-level acceptance cases for installed modeling guidance."""
from comprehension_harness.python.declare import canonical, narrative, planned_test
from efootprint.agent_guide.__main__ import main


@planned_test("agent-guidance#command: An unknown name lists every available lookup, ordered by similarity, without a traceback [unknown-name-helps]")
def test_unknown_lookup():
    pass


@planned_test("agent-guidance#command: `main` answers default, examples, class and focused-guide lookups from a core-only wheel outside the checkout [core-install-is-enough]")
def test_core_wheel_commands():
    pass


@planned_test("agent-guidance#class-reference: Every modeling class, including abstract canonical classes, renders in-process without constructing a model [every-class-answers]")
def test_every_modeling_class_answers():
    pass


@planned_test("agent-guidance#canonical-topics: Topics match their website prose and code after normalizing links and omitting executed scenario outputs and plots [one-text-per-topic]")
def test_shared_topic_text():
    pass


@planned_test("agent-guidance#guide-assembly: Python blocks from printed tutorials and guides run in reading order with their documented prerequisites [examples-run]")
def test_executable_guide_examples():
    pass


@planned_test("agent-guidance#guide-assembly: The guide retains the canonical sections and executable source verbatim apart from presentation [one-text-per-explanation]")
def test_canonical_guide_sections():
    pass


@planned_test("agent-guidance#guide-assembly: Website and command guides contain the same assembled text apart from link presentation [one-guide]")
def test_shared_guide_text():
    pass


@planned_test("agent-guidance#guide-assembly: Installed links resolve locally, including Smart building links from Industrial IoT and Edge hardware [references-resolve]")
def test_emitted_lookups():
    pass


@planned_test("agent-guidance#example-discovery: Every packaged example appears with a description and existing absolute script and JSON paths [every-example-listed]")
def test_example_catalogue():
    pass


@planned_test("agent-guidance#class-reference: Registered scenarios appear by JSON class in both lookups, with explanations ranked first and shared guides using their own prose [examples-by-class]")
def test_example_lookup_by_class():
    pass


@planned_test("agent-guidance#trial-errors: A fresh process builds and exports a non-cloud model without logging the BoaviztaCloudServer import [quiet-build]")
def test_quiet_non_cloud_build():
    pass


@planned_test("agent-guidance#entry-pointers: README URLs are absolute and repository destinations match tracked files [readme-links-resolve]")
def test_readme_links():
    pass


@narrative("An agent consults class metadata")
class TestClassMetadata:
    """A class lookup reads the installed class metadata and prints a reference with usable lookup links."""

    @canonical(steps=("class-metadata:resolve-class", "class-metadata:read-metadata", "class-metadata:format-reference"))
    @planned_test("agent-guidance#class-reference: Command and website references agree on descriptions, defaults, allowed values and pitfalls, retaining docstrings for empty calculated attributes [one-text-per-class]")
    def test_shared_class_reference(self):
        pass
