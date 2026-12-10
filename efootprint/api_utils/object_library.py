"""The object library: reference servers and edge devices kept apart from any model, copied in and out of it."""
import json

from efootprint.abstract_modeling_classes.modeling_object import ModelingObject
from efootprint.all_classes_in_order import ALL_EFOOTPRINT_CLASSES
from efootprint.api_utils.json_to_system import load_system_document
from efootprint.api_utils.system_to_json import inputs_only_document
from efootprint.core.hardware.edge.edge_device import EdgeDevice
from efootprint.core.hardware.server_base import ServerBase
from efootprint.narrate import built, narrate, planned


# @planned object-library-picking#library-load NotALibraryError, a ValueError, is raised for a document that holds
# models but no library, so a caller tells it apart from a damaged file.


class ObjectLibrary:
    """Reference hardware kept as entries, by name: servers and edge devices of every class a saved document holds,
    each whole with its parts. Hardware enters and leaves by copy, so what a library holds is never part of a model."""

    def __init__(self, entries: list[ModelingObject] = ()):
        built("object-library#library:keep-entries")
        self._entries = {}
        for modeling_object in entries:
            self.add(modeling_object)

    @property
    def entries(self) -> dict[str, str]:
        """Each entry's name with its class name, in name order, so a library lists the same before a save and
        after its load. The entries themselves are reached through ``make`` alone."""
        built("object-library#library:listing")
        return {name: self._entries[name].class_as_simple_str for name in sorted(self._entries)}

    def add(self, modeling_object: ModelingObject) -> None:
        """Keeps a copy of a server or an edge device, with its parts, under its name. Its class must be one a saved
        document holds (``ALL_EFOOTPRINT_CLASSES``), since the copy is a save and a load."""
        built("object-library#library:add")
        self._refuse_unless_new_entry(modeling_object)
        narrate("The library keeps a copy of the server under its name, its storage included: **hardware enters a "
                "library by copy alone**, so an entry is never part of a model and no edit of the model reaches it.",
                step="hardware-library:add")
        self._entries[modeling_object.name] = _copied_entry(modeling_object)

    def _refuse_unless_new_entry(self, modeling_object: ModelingObject) -> None:
        if (not isinstance(modeling_object, (ServerBase, EdgeDevice))
                or modeling_object.efootprint_class not in ALL_EFOOTPRINT_CLASSES):
            raise TypeError(f"{modeling_object.class_as_simple_str} {modeling_object.name!r} cannot be a library "
                            f"entry: only servers and edge devices of a class a saved document holds can.")
        if modeling_object.name in self._entries:
            raise ValueError(f"The library already has an entry named {modeling_object.name!r}.")

    def make(self, entry_name: str, name: str | None = None) -> ModelingObject:
        """A new copy of the entry named ``entry_name``, with its parts, ready to be used in a model. It takes
        ``name`` when given, the entry's name otherwise; its parts keep the names they have in the entry."""
        built("object-library#library:make")
        narrate("The entry is copied again for the other model, under ids of its own: **two servers made from one "
                "entry can share a model**, since an object's hash is its id, and the entry stays as it was.",
                step="hardware-library:make")
        return _copied_entry(self._entries[entry_name], name)


def _copied_entry(modeling_object: ModelingObject, name: str | None = None) -> ModelingObject:
    """A new object with the inputs of ``modeling_object`` and of what its inputs reach, each under a fresh id. The
    copy takes ``name`` when given, before its id is drawn, so that the id derives from it."""
    built("object-library#entry-copy:copy")
    narrate("The copy is an inputs-only document of the object and what its inputs reach, each object given a "
            "fresh id by `with_fresh_ids`, then loaded by `load_system_document`: **each value keeps its source, "
            "confidence and comment, and no computed value travels**.", step="hardware-library:copy")
    document = inputs_only_document([modeling_object])
    if name is not None:
        document[modeling_object.class_as_simple_str][modeling_object.id]["name"] = name
    document, new_ids = with_fresh_ids(document)
    _, flat_obj_dict, _ = load_system_document(document)
    return flat_obj_dict[new_ids[modeling_object.id]]


def with_fresh_ids(document: dict) -> tuple[dict, dict[str, str]]:
    """The document with a new id for each object, in its block key, its id field and every reference the loader
    reads (a string attribute, a list of ids, the keys of an input dict), and the map from old ids to new."""
    built("object-library#entry-copy:fresh-ids")
    class_blocks = {key: block for key, block in document.items() if key not in ("efootprint_version", "Sources")}
    new_ids = {}
    for block in class_blocks.values():
        for old_id, object_dict in block.items():
            new_ids[old_id] = ModelingObject.fresh_id(object_dict["name"])

    def renamed_attribute(attr_key, attr_value):
        if attr_key == "id" or (attr_key != "name" and isinstance(attr_value, str)):
            return new_ids.get(attr_value, attr_value)
        if isinstance(attr_value, list):
            return [new_ids.get(elt, elt) for elt in attr_value]
        if isinstance(attr_value, dict) and "label" not in attr_value:
            return {new_ids.get(key, key): value for key, value in attr_value.items()}
        return attr_value

    renamed_document = {key: value for key, value in document.items() if key not in class_blocks}
    for class_key, block in class_blocks.items():
        renamed_document[class_key] = {
            new_ids[old_id]: {attr_key: renamed_attribute(attr_key, attr_value)
                              for attr_key, attr_value in object_dict.items()}
            for old_id, object_dict in block.items()}
    return renamed_document, new_ids


def object_library_to_json(library: ObjectLibrary, output_filepath=None, indent=4) -> dict:
    """The library document of ``library``, written to ``output_filepath`` when one is given."""
    built("object-library#library-file:save")
    narrate("The library document is a system document without System: its entries' inputs in name order, stamped with "
            "the version. **An entry has no usage, so no computed value and no calculation graph is written.**",
            step="hardware-library:save")
    document = inputs_only_document(library._entries[name] for name in library.entries)
    if output_filepath is not None:
        with open(output_filepath, "w") as file:
            file.write(json.dumps(document, indent=indent))
    return document


def load_object_library(document: dict) -> ObjectLibrary:
    """The library of a library document, of this version or an earlier one. A document that holds a System is a
    model's file and is refused: its hardware would stay part of the model the load builds."""
    built("object-library#library-file:load")
    planned("object-library-picking#library-load:workspace-refused",
            "A document with models, a workspace file, is refused with NotALibraryError, saying it holds several "
            "models and that each model's document carries its library.")
    planned("object-library-picking#library-load:from-model",
            "A document with a System gives the library under its object_library key; one without is refused with "
            "NotALibraryError, still naming load_system and ObjectLibrary.add.")
    if "System" in document:
        raise ValueError("This document holds a System: it is a model's file, not a library document. To put a "
                         "model's hardware in a library, load the model with load_system and give its servers or "
                         "edge devices to ObjectLibrary.add, which keeps a copy of each.")
    narrate("The document is loaded by `load_system_document`, upgraded by the system handlers when of an earlier "
            "version, and the servers and edge devices it builds become the entries under the document's ids: **copied "
            "no further, since nothing else holds them**, so a library saved back is the document it was loaded from.",
            step="hardware-library:load")
    _, flat_obj_dict, _ = load_system_document(document)
    library = ObjectLibrary()
    for modeling_object in flat_obj_dict.values():
        if isinstance(modeling_object, (ServerBase, EdgeDevice)):
            library._refuse_unless_new_entry(modeling_object)
            library._entries[modeling_object.name] = modeling_object
    return library
