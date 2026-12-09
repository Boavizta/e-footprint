"""The object library: reference servers and edge devices kept apart from any model, copied in and out of it."""
import uuid

from efootprint.abstract_modeling_classes.modeling_object import ModelingObject
from efootprint.abstract_modeling_classes.utils import css_escape
from efootprint.api_utils.json_to_system import load_system_document
from efootprint.api_utils.system_to_json import inputs_only_document
from efootprint.narrate import built, planned


class ObjectLibrary:
    """Reference hardware kept as entries, by name: servers and edge devices of every kind, each whole with its
    parts. Hardware enters and leaves by copy, so what a library holds is never part of a model."""

    def __init__(self, entries: list[ModelingObject] = ()):
        planned("object-library#library:keep-entries",
                "Adds each object given with `ObjectLibrary.add`, none by default; entries are kept privately, by "
                "name.")
        raise NotImplementedError("planned: object-library#library")

    @property
    def entries(self) -> dict[str, str]:
        planned("object-library#library:listing",
                "Gives each entry's name with its class name, never the entry itself.")
        raise NotImplementedError("planned: object-library#library")

    def add(self, modeling_object: ModelingObject) -> None:
        planned("object-library#library:add",
                "Refuses an object neither a server nor an edge device, then a name an entry has; else keeps "
                "`_copied_entry` of it.")
        raise NotImplementedError("planned: object-library#library")

    def make(self, name: str) -> ModelingObject:
        planned("object-library#library:make",
                "Gives `_copied_entry` of the entry of that name: a new object, ready to be used in a model.")
        raise NotImplementedError("planned: object-library#library")


def _copied_entry(modeling_object: ModelingObject) -> ModelingObject:
    """A new object with the inputs of ``modeling_object`` and of what its inputs reach, each under a fresh id."""
    built("object-library#entry-copy:copy")
    document, new_ids = with_fresh_ids(inputs_only_document([modeling_object]))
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
            suffix = str(uuid.uuid4())[:12]
            new_ids[old_id] = f"{css_escape(object_dict['name'])}-{suffix}" if ModelingObject._use_name_as_id \
                else suffix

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
    planned("object-library#library-file:save",
            "Writes `inputs_only_document` of every entry, to the file when one is given.")
    raise NotImplementedError("planned: object-library#library-file")


def load_object_library(document: dict) -> ObjectLibrary:
    planned("object-library#library-file:load",
            "Builds the document with `load_system_document`, which upgrades it, and gives `ObjectLibrary.__init__` "
            "each server and edge device as an entry.")
    raise NotImplementedError("planned: object-library#library-file")
