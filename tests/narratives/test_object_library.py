"""The narrative of reference hardware kept in a library apart from any model, saved beside the models of a workspace
file and made into another model."""
import json

from comprehension_harness.python.declare import canonical, narrative, titled
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.api_utils.json_to_system import load_system, load_systems
from efootprint.api_utils.object_library import ObjectLibrary, load_object_library, object_library_to_json
from efootprint.api_utils.system_to_json import system_to_json, workspace_to_json
from efootprint.constants.units import u
from efootprint.narrate import event
from tests.integration_tests.integration_simple_system_base_class import IntegrationTestSimpleSystemBaseClass


@narrative("Hardware is kept in a library and reused in another model",
           rides_on=("A system is saved to a file and loaded back",
                     "An edit voids what read it and recomputes what is asked",
                     "A model is constructed from inputs and linked into a system"))
class TestObjectLibrary:
    """A server of one model is added to a library, written with that model to a workspace file, loaded back and made
    into another model. Hardware enters and leaves a library by copy, so the library and the models share no
    object."""

    # @planned object-library-picking#model-document-library The reference case reads its library from the workspace
    # file's model, and the beside-models step becomes system_to_json's, reworded.

    @canonical(steps=("hardware-library:add", "hardware-library:copy", "hardware-library:beside-models",
                      "hardware-library:save", "hardware-library:load", "hardware-library:make"))
    @titled("object-library#library-narrative: a server reused in another model through a workspace file's "
            "library shares no object with the first or the library [independent-copies]")
    def test_a_server_of_one_model_is_reused_in_another_through_a_library(self, tmp_path):
        first_system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
        other_system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
        server = first_system.servers[0]

        event("A modeler adds a server of their model to a library.")
        library = ObjectLibrary([server])
        entry = library._entries[server.name]

        event("The modeler saves the model with the library to a workspace file.")
        workspace_filepath = tmp_path / "workspace.json"
        workspace_dict = workspace_to_json([first_system], output_filepath=workspace_filepath,
                                           object_library=library)

        event("The modeler loads the workspace file's models back.")
        saved = json.loads(workspace_filepath.read_text())
        loaded_systems = load_systems(saved)

        event("The modeler reads the library from the workspace file's object_library key.")
        loaded_library = load_object_library(saved["object_library"])

        event("The modeler makes two servers from the entry for another model.")
        first_made, second_made = loaded_library.make(server.name), loaded_library.make(server.name)
        job_1, job_2 = other_system.jobs
        job_1.server = first_made
        job_2.server = second_made
        loaded_other_system = load_system(system_to_json(other_system))
        first_made.storage.data_storage_duration = SourceValue(7 * u.hours)

        assert workspace_dict == {
            "models": [system_to_json(first_system)], "object_library": object_library_to_json(library)}
        assert saved == workspace_dict
        assert [loaded.id for loaded in loaded_systems] == [first_system.id]
        objects = [server, server.storage, entry, entry.storage, first_made, first_made.storage]
        assert len({id(obj) for obj in objects}) == len({obj.id for obj in objects}) == len(objects)
        assert first_made.id != second_made.id
        assert {loaded.id for loaded in loaded_other_system.servers} == {first_made.id, second_made.id}
        assert loaded_library.make(server.name).storage.data_storage_duration.value == 3 * u.hours
