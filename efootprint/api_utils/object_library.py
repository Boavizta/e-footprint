"""The object library: reference servers and edge devices kept apart from any model, copied in and out of it."""
from efootprint.abstract_modeling_classes.modeling_object import ModelingObject
from efootprint.narrate import planned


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
    planned("object-library#entry-copy:copy",
            "Loads `inputs_only_document` of the object, rewritten by `with_fresh_ids`, with `load_system_document`, "
            "and returns the built object under the original's new id.")
    raise NotImplementedError("planned: object-library#entry-copy")


def with_fresh_ids(document: dict) -> tuple[dict, dict[str, str]]:
    planned("object-library#entry-copy:fresh-ids",
            "Gives each object a new id: block key, id field and every reference. Returns the document and the "
            "map from old ids to new.")
    raise NotImplementedError("planned: object-library#entry-copy")


def object_library_to_json(library: ObjectLibrary, output_filepath=None, indent=4) -> dict:
    planned("object-library#library-file:save",
            "Writes `inputs_only_document` of every entry, to the file when one is given.")
    raise NotImplementedError("planned: object-library#library-file")


def load_object_library(document: dict) -> ObjectLibrary:
    planned("object-library#library-file:load",
            "Builds the document with `load_system_document`, which upgrades it, and gives `ObjectLibrary.__init__` "
            "each server and edge device as an entry.")
    raise NotImplementedError("planned: object-library#library-file")
