"""Registry of introductory modeling examples shipped with the library."""
from dataclasses import dataclass
from pathlib import Path

HERE = Path(__file__).parent


@dataclass(frozen=True)
class IntroductoryExample:
    id: str
    name: str
    description: str
    json_path: Path
    source_path: Path
    reading_path: Path
    doc_path: str
    category: str = "introductory"


INTRODUCTORY_EXAMPLES: tuple[IntroductoryExample, ...] = (


    IntroductoryExample(
        id="ecommerce", name="E-commerce web and database",
        description="A shopping journey with a web application and shared product database.",
        json_path=HERE / "ecommerce.json",
        # @planned agent-guidance-modeling-recipes#reuse-assumptions Wrap a common grid-intensity quantity separately for the database and web servers.

        # @planned agent-guidance-modeling-recipes#reuse-assumptions Pass a copy of the database storage lifespan when constructing web storage.

        # @planned agent-guidance-modeling-recipes#reopen-exports Extend the authoring source after export to reopen the model and the ordered comparison in Python.
        source_path=HERE / "_authoring" / "ecommerce.py",
        reading_path=HERE / "ecommerce.md", doc_path="tutorial.md",
    ),
    IntroductoryExample(
        id="iot_industrial", name="Industrial IoT fleet",
        description="Fifteen factory sites of fifty sensors upload data for analyst dashboards.",
        json_path=HERE / "iot_industrial.json",
        source_path=HERE / "_authoring" / "iot_industrial.py",
        reading_path=HERE / "iot_industrial.md", doc_path="tutorial_edge.md"),
)
