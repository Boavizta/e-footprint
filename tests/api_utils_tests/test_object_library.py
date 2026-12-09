import json
import os.path

import efootprint
import pytest
from comprehension_harness.python.declare import titled
from efootprint.abstract_modeling_classes.explainable_object_base_class import Source
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.api_utils.json_to_system import load_system
from efootprint.api_utils.object_library import (
    ObjectLibrary, _copied_entry, load_object_library, object_library_to_json)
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


# @planned.remove object-library#library-narrative
# This test goes: the narrative case "a server reused in another model through a workspace file's library" holds it, planned.
@titled("object-library#library: a server, its entry by `ObjectLibrary.add` and a server made by "
        "`ObjectLibrary.make` share no object, storages included [independent-copies]")
def test_an_entry_and_its_copies_share_no_object():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    server = system.servers[0]
    library = ObjectLibrary([server])
    entry = library._entries[server.name]
    made = library.make(server.name)

    objects = [server, server.storage, entry, entry.storage, made, made.storage]
    assert len({id(obj) for obj in objects}) == len({obj.id for obj in objects}) == len(objects)

    made.storage.data_storage_duration = SourceValue(7 * u.hours)
    assert server.storage.data_storage_duration.value == 3 * u.hours
    assert library.make(server.name).storage.data_storage_duration.value == 3 * u.hours


@titled("object-library#library: `ObjectLibrary.add` refuses an object under a name an entry already "
        "has, leaving the library unchanged [distinct-names]")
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
@titled("object-library#library: `ObjectLibrary.entries` gives each entry's name with its own class name, a "
        "`GPUServer` and an `EdgeComputer` included")
def test_entries_give_each_name_with_its_class_name():
    library = ObjectLibrary([
        GPUServer.from_defaults("GPU server", storage=Storage.from_defaults("GPU server storage")),
        EdgeComputer.from_defaults("Edge computer", storage=EdgeStorage.from_defaults("Edge storage"))])

    assert library.entries == {"GPU server": "GPUServer", "Edge computer": "EdgeComputer"}


# Catches a lone part or a group kept as an entry, which the spec leaves out.
@titled("object-library#library: `ObjectLibrary.add` refuses an object neither a server nor an edge device, a "
        "storage alone among them, leaving the library unchanged")
def test_an_object_neither_a_server_nor_an_edge_device_is_refused():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    library = ObjectLibrary()

    for modeling_object in (system.servers[0].storage, system.usage_patterns[0].network, system):
        with pytest.raises(TypeError, match="only servers and edge devices"):
            library.add(modeling_object)

    assert library.entries == {}


# Catches a copy that would fail once begun: the loader passes over a class block it does not know.
@titled("object-library#library: `ObjectLibrary.add` refuses a server of a class no document can hold, a "
        "`BoaviztaServerFromConfig`, leaving the library unchanged")
def test_a_server_of_a_class_no_document_holds_is_refused():
    library = ObjectLibrary()
    server = BoaviztaServerFromConfig.from_defaults(
        "Boavizta server", storage=Storage.from_defaults("Boavizta server storage"))

    with pytest.raises(TypeError, match="only servers and edge devices of a class a saved document holds"):
        library.add(server)

    assert library.entries == {}


# @planned.remove object-library#library-narrative
# This test goes: the narrative case "a server reused in another model through a workspace file's library" holds it, planned.

# Catches `with_fresh_ids` skipped, or a reference left under its old id: two copies sharing an id collide in a
# model, since an object's hash is its id, and its save writes one of them.
@titled("object-library#library: two servers made from one entry have ids of their own: a system using both "
        "saves and loads both")
def test_two_servers_made_from_one_entry_share_a_model():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    library = ObjectLibrary([system.servers[0]])
    first, second = library.make("Default server"), library.make("Default server")
    job_1, job_2 = system.jobs
    job_1.server = first
    job_2.server = second

    loaded = load_system(system_to_json(system))

    assert first.id != second.id
    assert {server.id for server in loaded.servers} == {first.id, second.id}


# Catches a name set after the id is drawn: under the name-as-id convention the id would keep the entry's name.
@titled("object-library#library: `ObjectLibrary.make` under a name of its own gives that name and an id derived "
        "from it")
def test_a_server_made_under_a_name_of_its_own():
    server = Server.from_defaults("Reference server", storage=Storage.from_defaults("Reference storage"))
    library = ObjectLibrary([server])

    made = library.make("Reference server", name="Shop server")

    assert made.name == "Shop server"
    assert made.id.startswith("Shop-server-")
    assert made.storage.name == "Reference storage"
    assert library.entries == {"Reference server": "Server"}


@titled("object-library#entry-copy: an edge device in use is copied with its components, without the group "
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


@titled("object-library#entry-copy: a copied value keeps its source, its confidence and its comment")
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
@titled("object-library#entry-copy: `inputs_only_document` of a computed server in use is stamped with the "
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
@titled("object-library#library-file: a library written by `object_library_to_json` comes back from "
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


# @planned.remove object-library#library-narrative
# This test goes: the narrative case "`load_object_library` refuses a model's file" holds it, planned.

# Catches entries that are part of a model: a load keeps what it builds, and a model's file builds its servers in use.
@titled("object-library#library-file: `load_object_library` refuses a model's file, a document that holds a System")
def test_a_models_file_is_refused():
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()

    with pytest.raises(ValueError, match="model's file.*ObjectLibrary.add"):
        load_object_library(system_to_json(system))


# @planned.remove object-library#library-narrative
# This test goes: the narrative case "a library document of an earlier major version loads upgraded" holds it, planned.

# Catches a library document kept out of the upgrade handlers, or a handler failing on a document without System.
# No library document was written before version 27: the fixture, written at 27, is loaded under a 26 stamp so that the
# 26→27 handler makes the System-less pass. From 28 on, every later handler runs on this real 27 document as well.
@titled("object-library#workspace-library: a library document of an earlier major version loads upgraded, "
        "alone and from a workspace file [survives-upgrades]")
def test_a_library_of_an_earlier_version_loads_upgraded(monkeypatch):
    with open(os.path.join(API_UTILS_TEST_DIR, "object_library_v27.json")) as file:
        document = {**json.load(file), "efootprint_version": "26.0.0"}
    system, _ = IntegrationTestSimpleSystemBaseClass.generate_simple_system()
    # Through the file's form, so the workspace leg loads a document of its own, not the same dict again.
    workspace_dict = json.loads(json.dumps({**workspace_to_json([system]), "object_library": document}))
    upgraded_documents = []
    handler = VERSION_UPGRADE_HANDLERS[26]

    def recording_handler(upgraded_document, efootprint_classes_dict=None):
        upgraded_documents.append(upgraded_document)
        return handler(upgraded_document, efootprint_classes_dict)

    monkeypatch.setitem(VERSION_UPGRADE_HANDLERS, 26, recording_handler)

    for library_document in (document, workspace_dict["object_library"]):
        assert load_object_library(library_document).entries == {
            "Application server": "Server", "Checkout kiosk": "EdgeComputer", "Inference server": "GPUServer"}
    assert len(upgraded_documents) == 2
    assert all("System" not in upgraded_document for upgraded_document in upgraded_documents)
