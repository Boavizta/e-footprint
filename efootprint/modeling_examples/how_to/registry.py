"""Registry of how-to modeling content shipped with the library.

Two decoupled concepts:

- ``HowToExample`` — a loadable reference ``System`` (serialized JSON) that backs
  the interface's example picker.
- ``HowToGuide`` — a documentation page with its own Python source or a source
  shared with a picker example. The database and server-to-server guides use
  different sections of the same e-commerce source.
"""
from dataclasses import dataclass
from pathlib import Path

HERE = Path(__file__).parent


@dataclass(frozen=True)
class HowToExample:
    id: str
    name: str
    description: str
    json_path: Path
    source_path: Path
    reading_path: Path
    category: str = "how_to"


HOW_TO_EXAMPLES: tuple[HowToExample, ...] = (

    HowToExample(
        id="machine_learning_workflow",
        name="Machine learning workflow",
        description="Training on a {class:GPUServer} plus recurrent inference jobs.",
        json_path=HERE / "machine_learning_workflow.json",
        source_path=HERE / "_authoring" / "machine_learning_workflow.py",
        reading_path=HERE / "machine_learning_workflow.md",
    ),
    HowToExample(id="video_streaming", name="Video streaming service",
                 description="A streaming service derives resource needs for its video jobs.",
                 json_path=HERE / "video_streaming.json",
                 source_path=HERE / "_authoring" / "video_streaming.py",
                 reading_path=HERE / "video_streaming.md"),
    HowToExample(
        id="ai_chatbot", name="AI chatbot",
        description="A chatbot served by a web app that routes simple and complex prompts to small and large LLM APIs.",
        json_path=HERE / "ai_chatbot.json",
        source_path=HERE / "_authoring" / "ai_chatbot.py",
        reading_path=HERE / "ai_chatbot.md"),

    HowToExample(
        id="genai_video", name="GenAI marketing video",
        description="A marketing team produces a short social-media video with generative-AI video "
                    "providers: writing prompts, exploring drafts, generating final clips, editing "
                    "locally, and publishing to a CDN. No web service of their own.",
        json_path=HERE / "genai_video.json",
        source_path=HERE / "_authoring" / "genai_video.py",
        reading_path=HERE / "genai_video.md"),

    HowToExample(
        id="smart_building", name="Smart building",
        description="Office buildings with a component-built gateway, thermostats and security cameras.",
        json_path=HERE / "smart_building.json",
        source_path=HERE / "_authoring" / "smart_building.py",
        reading_path=HERE / "smart_building.md"),
)


@dataclass(frozen=True)
class HowToGuide:
    id: str
    name: str
    doc_path: str
    example_id: str | None = None
    section_ids: tuple[str, ...] = ()
    source_path: Path | None = None

    @property
    def reading_path(self) -> Path:
        return HERE / f"{self.id}.md"


HOW_TO_GUIDES: tuple[HowToGuide, ...] = (

    HowToGuide(
        id="machine_learning_workflow",
        name="How to model a machine learning workflow",
        doc_path="machine_learning_workflow.md",
        example_id="machine_learning_workflow",
    ),
    HowToGuide(
        id="database_modeling",
        section_ids=("imports", "database"),
        name="How to model a database",
        doc_path="database_modeling.md",
        example_id="ecommerce",
    ),
    HowToGuide(
        id="server_to_server_interaction",
        section_ids=("imports", "database", "web", "journey"),
        name="How to model server-to-server interaction",
        doc_path="server_to_server_interaction.md",
        example_id="ecommerce",
    ),
    HowToGuide(id="video_streaming", name="How to model a streaming service",
               doc_path="video_streaming.md", example_id="video_streaming"),
    HowToGuide(id="ai_chatbot", name="How to model calls to a hosted language model",
               doc_path="ai_chatbot.md", example_id="ai_chatbot"),

    HowToGuide(id="genai_video", name="How to model generative video",
               doc_path="genai_video.md", example_id="genai_video"),

    HowToGuide(id="smart_building", name="How to model edge hardware",
               doc_path="smart_building.md", example_id="smart_building"),
    HowToGuide(id="attributing_footprint", name="How to attribute a footprint",
               doc_path="attributing_footprint.md", source_path=HERE / "_authoring" / "attributing_footprint.py"),

    # @planned object-library#guide
    # "How to reuse hardware across models", id reusing_hardware, with its own source in _authoring; also in the
    # mkdocs nav under How-to guides.
)
