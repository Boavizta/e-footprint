import json
import os.path

import efootprint
import pytest
from comprehension_harness.python.declare import titled
from efootprint.abstract_modeling_classes.explainable_object_base_class import Source
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.api_utils.json_to_system import load_system_document
from efootprint.api_utils.object_library import (
    NotALibraryError, ObjectLibrary, _copied_entry, load_object_library, object_library_to_json)
from efootprint.api_utils.system_to_json import (
    CALCULATION_GRAPH_KEY, inputs_only_document, system_to_json, workspace_to_json)
from efootprint.api_utils.version_upgrade_handlers import VERSION_UPGRADE_HANDLERS
from efootprint.builders.hardware.boavizta_server_from_config import BoaviztaServerFromConfig
from efootprint.builders.hardware.edge.edge_computer import EdgeComputer
from efootprint.core.hardware.edge.edge_storage import EdgeStorage
from efootprint.constants.units import u
from efootprint.core.hardware.gpu_server import GPUServer
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.storage import Storage
from tests.integration_tests.integration_edge_device_group_base_class import IntegrationEdgeDeviceGroupBaseClass
from tests.integration_tests.integration_simple_system_base_class import IntegrationTestSimpleSystemBaseClass

API_UTILS_TEST_DIR = os.path.dirname(os.path.abspath(__file__))


@titled("`ObjectLibrary.add` refuses an object under a name an entry already "
        "has, leaving the library unchanged")
def test_a_name_an_entry_has_is_refused():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    server = system.servers[0]
    library = ObjectLibrary([server])
    entry = library._entries[server.name]

    with pytest.raises(ValueError, match=server.name):
        library.add(GPUServer.from_defaults(server.name, storage=Storage.from_defaults("other storage")))

    assert library.entries == {server.name: "Server"}
    assert library._entries[server.name] is entry


# Catches an entry listed under its base class, or the entry object itself handed out.
@titled("`ObjectLibrary.entries` gives each entry's name with its own class name, a "
        "`GPUServer` and an `EdgeComputer` included")
def test_entries_give_each_name_with_its_class_name():
    library = ObjectLibrary([
        GPUServer.from_defaults("GPU server", storage=Storage.from_defaults("GPU server storage")),
        EdgeComputer.from_defaults("Edge computer", storage=EdgeStorage.from_defaults("Edge storage"))])

    assert library.entries == {"GPU server": "GPUServer", "Edge computer": "EdgeComputer"}


# Catches a lone part or a group kept as an entry, which the spec leaves out.
@titled("`ObjectLibrary.add` refuses an object neither a server nor an edge device, a "
        "storage alone among them, leaving the library unchanged")
def test_an_object_neither_a_server_nor_an_edge_device_is_refused():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    library = ObjectLibrary()

    for modeling_object in (system.servers[0].storage, system.usage_patterns[0].network, system):
        with pytest.raises(TypeError, match="only servers and edge devices"):
            library.add(modeling_object)

    assert library.entries == {}


# Catches a copy that would fail once begun: the loader passes over a class block it does not know.
@titled("`ObjectLibrary.add` refuses a server of a class no document can hold, a "
        "`BoaviztaServerFromConfig`, leaving the library unchanged")
def test_a_server_of_a_class_no_document_holds_is_refused():
    library = ObjectLibrary()
    server = BoaviztaServerFromConfig.from_defaults(
        "Boavizta server", storage=Storage.from_defaults("Boavizta server storage"))

    with pytest.raises(TypeError, match="only servers and edge devices of a class a saved document holds"):
        library.add(server)

    assert library.entries == {}


# Catches a name set after the id is drawn: under the name-as-id convention the id would keep the entry's name.
@titled("`ObjectLibrary.make` under a name of its own gives that name and an id derived "
        "from it")
def test_a_server_made_under_a_name_of_its_own():
    server = Server.from_defaults("Reference server", storage=Storage.from_defaults("Reference storage"))
    library = ObjectLibrary([server])

    made = library.make("Reference server", name="Shop server")

    assert made.name == "Shop server"
    assert made.id.startswith("Shop-server-")
    assert made.storage.name == "Reference storage"
    assert library.entries == {"Reference server": "Server"}


@titled("an edge device in use is copied with its components, without the group "
        "that deploys it")
def test_an_edge_device_in_use_is_copied_without_its_group():
    system, _ = IntegrationEdgeDeviceGroupBaseClass.generate_edge_device_group_system()
    edge_device = next(obj for obj in system.all_linked_objects if obj.name == "grouped edge device")
    assert edge_device.explainable_object_dicts_containers

    copy = _copied_entry(edge_device)

    assert copy.id != edge_device.id
    assert [component.name for component in copy.components] == [
        component.name for component in edge_device.components]
    assert not {component.id for component in copy.components} & {
        component.id for component in edge_device.components}
    assert copy.explainable_object_dicts_containers == []
    assert "EdgeDeviceGroup" not in inputs_only_document([edge_device])


@titled("a copied value keeps its source, its confidence and its comment")
def test_a_copied_value_keeps_what_the_modeler_said_of_it():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    server = system.servers[0]
    server.base_ram_consumption = SourceValue(
        512 * u.MB_ram, source=Source("Vendor sheet", "https://example.org/sheet"), confidence="high",
        comment="Measured at idle")

    copied_value = _copied_entry(server).base_ram_consumption

    assert copied_value.value == 512 * u.MB_ram
    assert (copied_value.source.name, copied_value.source.link) == ("Vendor sheet", "https://example.org/sheet")
    assert (copied_value.confidence, copied_value.comment) == ("high", "Measured at idle")


# Catches the model's computed values or calculation graph travelling into an entry, where a load would trust them,
# and a document left without the stamp its later upgrade reads.
@titled("`inputs_only_document` of a computed server in use is stamped with the "
        "efootprint version and writes inputs only, no calculation graph")
def test_the_document_of_a_server_in_use_holds_its_inputs_alone():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    system.total_footprint
    server = system.servers[0]

    document = inputs_only_document([server])

    assert document["efootprint_version"] == efootprint.__version__
    assert CALCULATION_GRAPH_KEY not in document
    assert set(document) - {"efootprint_version", "Sources"} == {"Server", "Storage"}
    assert document["Server"][server.id] == server.to_json(save_computed_state=False)


# Written through a file: `object_library_to_json` given an output path and the file read back, so a library the
# file does not receive fails here too.
@titled("a library written by `object_library_to_json` comes back from "
        "`load_object_library` with the same `ObjectLibrary.entries`")
def test_a_library_saved_and_loaded_back_keeps_its_entries(tmp_path):
    # Added in an order that is neither name order nor the loader's class order (edge computers before servers).
    library = ObjectLibrary([
        GPUServer.from_defaults("Inference server", storage=Storage.from_defaults("Inference server storage")),
        EdgeComputer.from_defaults("Checkout kiosk", storage=EdgeStorage.from_defaults("Checkout kiosk storage")),
        Server.from_defaults("Application server", storage=Storage.from_defaults("Application server storage"))])
    output_filepath = tmp_path / "library.json"

    object_library_to_json(library, output_filepath=output_filepath)
    saved_text = output_filepath.read_text()
    loaded = load_object_library(json.loads(saved_text))

    assert list(loaded.entries.items()) == list(library.entries.items()) == [
        ("Application server", "Server"), ("Checkout kiosk", "EdgeComputer"), ("Inference server", "GPUServer")]
    # A load keeps the document's ids and a save writes the entries in name order: the file is the same, to the byte.
    saved_again = object_library_to_json(loaded)
    assert saved_again == json.loads(saved_text)
    assert json.dumps(saved_again, indent=4) == saved_text


# Catches entries that are part of a model: a load keeps what it builds, and a model's file builds its servers in use.
@titled("object-library-picking#library-load: `load_object_library` gives the library a single-system file "
        "carries, and refuses one carrying none, naming `load_system` and `ObjectLibrary.add` "
        "[model-file-gives-its-library]")
def test_a_models_file_gives_the_library_it_carries():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    library = ObjectLibrary([GPUServer.from_defaults("GPU server", storage=Storage.from_defaults("GPU storage"))])
    model_document = {**system_to_json(system), "object_library": object_library_to_json(library)}

    loaded = load_object_library(model_document)

    assert loaded.entries == {"GPU server": "GPUServer"}
    with pytest.raises(NotALibraryError, match="carries no library.*load_system.*ObjectLibrary.add"):
        load_object_library(system_to_json(system))


@titled("object-library-picking#library-load: `load_object_library` refuses a workspace file with an error of "
        "its own kind, saying it holds several models, not a library [workspace-files-refused]")
def test_a_workspace_file_is_refused():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()

    with pytest.raises(NotALibraryError,
                       match="several models, not a library.*Each model's document carries its own library"):
        load_object_library(workspace_to_json([system]))


# Catches a later loader that builds every block it meets: the library's entries would join the model it loads.
@titled("object-library-picking#model-document-library: a model loaded from a document that carries a library "
        "builds none of the library's entries [library-outside-the-model]")
def test_a_model_loaded_with_its_library_holds_none_of_its_entries():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    library = ObjectLibrary([GPUServer.from_defaults("GPU server", storage=Storage.from_defaults("GPU storage"))])
    library_ids = {entry.id for entry in library._entries.values()} | {
        entry.storage.id for entry in library._entries.values()}

    _, flat_obj_dict, _ = load_system_document(system_to_json(system, object_library=library))

    assert flat_obj_dict.keys() == load_system_document(system_to_json(system))[1].keys()
    assert not library_ids & flat_obj_dict.keys()


# Catches a library document kept out of the upgrade handlers, or a handler failing on a document without System.
# No library document was written before version 27: the fixture, written at 27, is loaded under a 26 stamp so that the
# 26→27 handler makes the System-less pass. From 28 on, every later handler runs on this real 27 document as well.
@titled("object-library-picking#library-load: a library document of an earlier major version loads upgraded, "
        "alone and from a model's document")
def test_a_library_of_an_earlier_version_loads_upgraded(monkeypatch):
    with open(os.path.join(API_UTILS_TEST_DIR, "object_library_v27.json")) as file:
        document = {**json.load(file), "efootprint_version": "26.0.0"}
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    # Through the file's form, so the model document's leg loads a library of its own, not the same dict again.
    model_document = json.loads(json.dumps({**system_to_json(system), "object_library": document}))
    upgraded_documents = []
    handler = VERSION_UPGRADE_HANDLERS[26]

    def recording_handler(upgraded_document, efootprint_classes_dict=None):
        upgraded_documents.append(upgraded_document)
        return handler(upgraded_document, efootprint_classes_dict)

    monkeypatch.setitem(VERSION_UPGRADE_HANDLERS, 26, recording_handler)

    for library_document in (document, model_document):
        assert load_object_library(library_document).entries == {
            "Application server": "Server", "Checkout kiosk": "EdgeComputer", "Inference server": "GPUServer"}
    assert len(upgraded_documents) == 2
    assert all("System" not in upgraded_document for upgraded_document in upgraded_documents)
