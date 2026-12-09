from comprehension_harness.python.declare import planned_test


@planned_test("object-library#library: a server, its entry by `ObjectLibrary.add` and a server made by "
              "`ObjectLibrary.make` share no object, storages included [independent-copies]")
def test_an_entry_and_its_copies_share_no_object():
    pass


@planned_test("object-library#library: `ObjectLibrary.add` refuses an object under a name an entry already "
              "has, leaving the library unchanged [distinct-names]")
def test_a_name_an_entry_has_is_refused():
    pass


# Catches an entry listed under its base class, or the entry object itself handed out.
@planned_test("object-library#library: `ObjectLibrary.entries` gives each entry's name with its own class name, a "
              "`GPUServer` and an `EdgeComputer` included")
def test_entries_give_each_name_with_its_class_name():
    pass


# Catches a lone part or a group kept as an entry, which the spec leaves out.
@planned_test("object-library#library: `ObjectLibrary.add` refuses an object neither a server nor an edge device, a "
              "storage alone among them, leaving the library unchanged")
def test_an_object_neither_a_server_nor_an_edge_device_is_refused():
    pass


# Catches `with_fresh_ids` skipped, or a reference left under its old id: two copies sharing an id collide in a
# model, since an object's hash is its id, and its save writes one of them.
@planned_test("object-library#library: two servers made from one entry have ids of their own: a system using both "
              "saves and loads both")
def test_two_servers_made_from_one_entry_share_a_model():
    pass


@planned_test("object-library#entry-copy: an edge device in use is copied with its components, without the group "
              "that deploys it")
def test_an_edge_device_in_use_is_copied_without_its_group():
    pass


@planned_test("object-library#entry-copy: a copied value keeps its source, its confidence and its comment")
def test_a_copied_value_keeps_what_the_modeler_said_of_it():
    pass


# Catches the model's computed values or calculation graph travelling into an entry, where a load would trust them,
# and a document left without the stamp its later upgrade reads.
@planned_test("object-library#entry-copy: `inputs_only_document` of a computed server in use is stamped with the "
              "efootprint version and writes inputs only, no calculation graph")
def test_the_document_of_a_server_in_use_holds_its_inputs_alone():
    pass


# Written through a file: `object_library_to_json` given an output path and the file read back, so a library the
# file does not receive fails here too.
@planned_test("object-library#library-file: a library written by `object_library_to_json` comes back from "
              "`load_object_library` with the same `ObjectLibrary.entries`")
def test_a_library_saved_and_loaded_back_keeps_its_entries():
    pass


# Catches a library document kept out of the upgrade handlers, or a handler failing on a document without System.
# No library was written before this feature: the earlier document is one written today under an earlier stamp.
@planned_test("object-library#workspace-library: a library document of an earlier major version loads upgraded, "
              "alone and from a workspace file [survives-upgrades]")
def test_a_library_of_an_earlier_version_loads_upgraded():
    pass
