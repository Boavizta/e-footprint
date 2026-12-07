from comprehension_harness.python.declare import planned_test


@planned_test("object-library#library: a server, its entry by `ObjectLibrary.add` and a server made by "
              "`ObjectLibrary.make` share no object, storages included [independent-copies]")
def test_an_entry_and_its_copies_share_no_object():
    pass


@planned_test("object-library#library: `ObjectLibrary.add` refuses an object under a name an entry already "
              "has, leaving the library unchanged [distinct-names]")
def test_a_name_an_entry_has_is_refused():
    pass


@planned_test("object-library#entry-copy: an edge device in use is copied with its components, without the group "
              "that deploys it")
def test_an_edge_device_in_use_is_copied_without_its_group():
    pass


@planned_test("object-library#entry-copy: a copied value keeps its source, its confidence and its comment")
def test_a_copied_value_keeps_what_the_modeler_said_of_it():
    pass


@planned_test("object-library#library-file: a library written by `object_library_to_json` comes back from "
              "`load_object_library` with the same `ObjectLibrary.entries`")
def test_a_library_saved_and_loaded_back_keeps_its_entries():
    pass


@planned_test("object-library#workspace-library: a library document of an earlier major version loads upgraded, "
              "alone and from a workspace file [survives-upgrades]")
def test_a_library_of_an_earlier_version_loads_upgraded():
    pass
