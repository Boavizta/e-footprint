"""Registry of introductory modeling examples shipped with the library."""
from dataclasses import dataclass
from pathlib import Path

HERE = Path(__file__).parent


# @planned agent-guidance#example-discovery Add names, descriptions and script paths to introductory metadata and register the canonical reference model with its JSON and authoring wrapper.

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
        source_path=HERE / "_authoring" / "ecommerce.py",
        reading_path=HERE / "ecommerce.md", doc_path="tutorial.md",
    ),
    # @planned edge-hardware-guide#find-the-guide Link from “One site contains fifty sensors” in the IoT authoring source to smart_building.md and reconvert its reading and downloads.

    IntroductoryExample(
        id="iot_industrial", name="Industrial IoT fleet",
        description="Fifteen factory sites of fifty sensors upload data for analyst dashboards.",
        json_path=HERE / "iot_industrial.json",
        source_path=HERE / "_authoring" / "iot_industrial.py",
        reading_path=HERE / "iot_industrial.md", doc_path="tutorial_edge.md"),
)
