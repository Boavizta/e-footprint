import json

import pytest

from comprehension_harness.python.declare import titled
from efootprint.abstract_modeling_classes.reactive_core import computed_slots
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.api_utils.json_to_system import load_system, load_systems
from efootprint.api_utils.object_library import ObjectLibrary, object_library_to_json
from efootprint.api_utils.system_to_json import system_to_json, workspace_to_json
from efootprint.comparison.duplication import duplicate_system
from efootprint.constants.units import u
from efootprint.core.hardware.gpu_server import GPUServer
from efootprint.core.hardware.storage import Storage
from tests.integration_tests.integration_simple_system_base_class import IntegrationTestSimpleSystemBaseClass


@titled("`workspace_to_json` writes the dict it returns to the file it is given")
def test_workspace_to_json_writes_the_file_it_is_given(tmp_path):
    """Test that workspace_to_json writes the dict it returns to the file it is given."""
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    output_filepath = tmp_path / "workspace.json"

    workspace_dict = workspace_to_json([system], output_filepath=output_filepath)

    assert workspace_dict == {"models": [system_to_json(system)]}
    assert json.loads(output_filepath.read_text()) == workspace_dict


# Catches a list written as one library, a model left without the library given once, or a library written beside the
# models: the narrative writes one system with one library, which tells none of these apart.
@titled("object-library-picking#workspace-libraries: `workspace_to_json` writes one library into every model's "
        "document, and from a list a library or none to each, in order")
def test_libraries_are_written_into_each_model():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    systems = [system, duplicate_system(system), duplicate_system(system)]
    library = ObjectLibrary([system.servers[0]])
    other_library = ObjectLibrary([GPUServer.from_defaults("GPU server", storage=Storage.from_defaults("GPU storage"))])

    one_library = workspace_to_json(systems, object_library=library)
    listed_libraries = workspace_to_json(systems, object_library=[other_library, None, library])

    assert one_library == {"models": [system_to_json(item, object_library=library) for item in systems]}
    assert [model.get("object_library") for model in listed_libraries["models"]] == [
        object_library_to_json(other_library), None, object_library_to_json(library)]
    assert "object_library" not in listed_libraries["models"][1]
    assert set(listed_libraries) == {"models"}


@titled("`workspace_to_json` refuses two systems sharing a System id, naming the id "
        "and duplicate_system")
def test_two_systems_sharing_a_system_id_are_refused():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    with pytest.raises(ValueError) as error:
        workspace_to_json([system, load_system(system_to_json(system))])

    assert system.id in str(error.value)
    assert "duplicate_system" in str(error.value)


@titled("systems written by `workspace_to_json` come back from `load_systems` in "
        "their order, each as its own save and load gives it")
def test_systems_saved_to_one_file_load_back_in_their_order():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    system.total_footprint
    other = duplicate_system(system)
    other.servers[0].base_ram_consumption = SourceValue(400 * u.MB_ram)
    other.total_footprint

    systems = [other, system, duplicate_system(system)]
    loaded_systems = load_systems(workspace_to_json(systems))

    assert [system_to_json(loaded) for loaded in loaded_systems] == [system_to_json(item) for item in systems]
    assert all(computed_slots(type(loaded))["total_footprint"].peek(loaded) is not None
               for loaded in loaded_systems)
