import json

import efootprint
from efootprint.abstract_modeling_classes.explainable_object_base_class import ExplainableObject
from efootprint.abstract_modeling_classes.explainable_object_dict import ExplainableObjectDict
from efootprint.abstract_modeling_classes.modeling_object import ModelingObject
from efootprint.abstract_modeling_classes.reactive_core import (
    computed_slots, peek_instance_slot_registry, serialized_slots)
from efootprint.narrate import built, event, narrate, planned

CALCULATION_GRAPH_KEY = "calculation_graph"


def materialize_serialized_state(modeling_objects):
    """Explicitly compute every ``serialize=True`` slot on the supplied modeling objects.

    Serialization itself remains passive and only peeks at cached values. Call this operation at a
    boundary that requires a complete snapshot, such as a user-triggered export, before serializing
    and building the calculation graph.
    """
    if isinstance(modeling_objects, ModelingObject):
        modeling_objects = [modeling_objects] + getattr(modeling_objects, "all_linked_objects", [])

    for modeling_object in dict.fromkeys(modeling_objects):
        for attr_name in serialized_slots(modeling_object.efootprint_class):
            getattr(modeling_object, attr_name)


def recursively_write_json_dict(
        output_dict, mod_obj, save_computed_state, deferred_linked_objects=None,
        deferred_linked_object_ids=None, is_processing_deferred_links=False, sources_by_id=None,
        collected_objects=None):
    # Only the call that created the queue writes the objects found through dict links. A caller that hands in its
    # own queue gets them back in it, unwritten: `inputs_only_document` relies on that to leave them out.
    owns_deferred_queue = deferred_linked_objects is None
    if deferred_linked_objects is None:
        deferred_linked_objects = []
        deferred_linked_object_ids = set()
    mod_obj_class = mod_obj.class_as_simple_str
    if mod_obj_class not in output_dict:
        output_dict[mod_obj_class] = {}
    if mod_obj.id not in output_dict[mod_obj_class]:
        output_dict[mod_obj_class][mod_obj.id] = mod_obj.to_json(save_computed_state)
        if collected_objects is not None:
            collected_objects.append(mod_obj)

        def add_deferred_linked_object(candidate):
            if (
                    candidate is not None
                    and isinstance(candidate, ModelingObject)
                    and candidate.id not in output_dict.get(candidate.class_as_simple_str, {})
                    and candidate.id not in deferred_linked_object_ids):
                deferred_linked_objects.append(candidate)
                deferred_linked_object_ids.add(candidate.id)

        def collect_sources(value):
            if isinstance(value, ExplainableObject) and value.source is not None:
                sources_by_id.setdefault(value.source.id, value.source)
            elif isinstance(value, ExplainableObjectDict):
                for elt in dict.values(value):
                    if isinstance(elt, ExplainableObject) and elt.source is not None:
                        sources_by_id.setdefault(elt.source.id, elt.source)

        # Objects are discovered through inputs and input dicts only, so which objects are written, and in
        # which order, does not depend on what happens to be computed: a save after a display writes the
        # same bytes. Computed values live in the reactive slots, not the instance dict, and are scanned for
        # their sources only: the sources gathered here are *candidates*, filtered down to those a serialized
        # value actually references (see ``collect_referenced_source_ids``). peek, never pull — saving a
        # model must not compute it.
        for key, value in mod_obj.__dict__.items():
            if key.startswith("_"):
                continue
            if sources_by_id is not None:
                collect_sources(value)
            if isinstance(value, ModelingObject):
                recursively_write_json_dict(output_dict, value, save_computed_state, deferred_linked_objects,
                                            deferred_linked_object_ids, sources_by_id=sources_by_id,
                                            collected_objects=collected_objects)
            elif isinstance(value, list) and len(value) > 0 and isinstance(value[0], ModelingObject):
                for mod_obj_elt in value:
                    recursively_write_json_dict(output_dict, mod_obj_elt, save_computed_state,
                                                deferred_linked_objects, deferred_linked_object_ids,
                                                sources_by_id=sources_by_id, collected_objects=collected_objects)
            elif isinstance(value, ExplainableObjectDict):
                for dict_key in dict.keys(value):
                    add_deferred_linked_object(dict_key)
        if sources_by_id is not None:
            # efootprint_class, not type(mod_obj): objects reached through relationships arrive wrapped in
            # ContextualModelingObjectAttribute, whose own class declares no computed slots.
            for descriptor in computed_slots(mod_obj.efootprint_class).values():
                collect_sources(descriptor.peek(mod_obj))
        for dict_container in mod_obj.explainable_object_dicts_containers:
            if dict_container._computed_binding() is None:
                add_deferred_linked_object(dict_container.modeling_obj_container)

        if owns_deferred_queue and not is_processing_deferred_links:
            while deferred_linked_objects:
                next_obj = deferred_linked_objects.pop(0)
                deferred_linked_object_ids.discard(next_obj.id)
                recursively_write_json_dict(
                    output_dict, next_obj, save_computed_state, deferred_linked_objects,
                    deferred_linked_object_ids, is_processing_deferred_links=True, sources_by_id=sources_by_id,
                    collected_objects=collected_objects)

    return output_dict


def _slot_address(obj_id, registry_key):
    """The hashable address of a slot. A dict sub-slot keyed by a modeling object carries the key's id; one
    keyed by another key object (an attribution coordinate) carries the key's class name and its components'
    ids, written as ``{"ClassName": {component: id}}`` (see ``_json_node``)."""
    if not isinstance(registry_key, tuple):
        return obj_id, registry_key, None
    name, key = registry_key
    if isinstance(key, ModelingObject):
        return obj_id, name, key.id
    return obj_id, name, (type(key).__name__, tuple(key.to_json_key().items()))


def _key_object_ids(key_part) -> set:
    """The ids of the objects an address's key part references."""
    if key_part is None:
        return set()
    if isinstance(key_part, str):
        return {key_part}
    _, components = key_part
    return {object_id for _, object_id in components}


def _json_node(address) -> list:
    obj_id, name, key_part = address
    if isinstance(key_part, tuple):
        class_name, components = key_part
        key_part = {class_name: dict(components)}
    return [obj_id, name, key_part]


def _address_sort_key(address):
    # The key part's text only orders nodes deterministically; it is not decoded.
    return address[0], address[1], "" if address[2] is None else str(address[2])


def calculation_graph_section(objects) -> dict:
    """The calculation-graph section of a document: each node a (container id, attribute name, dict key)
    triple, the dict key null, a modeling object's id, or a key object's class name and components by
    object id; each edge calculus or structural; the labels of the values cached at save, best effort.
    Nodes and edges are sorted, so a given model state always gives the same section."""
    narrate("The calculation graph is written beside the objects: which computed slot read which, **the slots "
            "whose values are not saved included**, so that an edit after the load reaches the saved values "
            "through them.")
    serialized_object_ids = {obj.id for obj in objects}
    address_by_slot_id = {}
    slot_by_address = {}
    for obj in objects:
        registry = peek_instance_slot_registry(obj)
        for registry_key, slot in registry.items():
            address = _slot_address(obj.id, registry_key)
            if not _key_object_ids(address[2]) <= serialized_object_ids:
                # A slot keyed by an object (or a coordinate with a component) outside the serialized set,
                # e.g. an edge usage pattern unlinked from its system but not deleted: dead post-load, like
                # any dependency on a foreign object.
                continue
            address_by_slot_id[id(slot)] = address
            slot_by_address[address] = slot

    edges_by_address = {}
    referenced_addresses = set()
    for address, slot in slot_by_address.items():
        if slot.getter is None:
            continue
        # Dependencies on objects outside the serialized set (e.g. a formerly linked object) are
        # dropped: they cannot be written to after a load, so their edges are dead.
        calculus_addresses = sorted(
            {dep_address for dependency in slot.calculus_dependencies
             if (dep_address := address_by_slot_id.get(id(dependency))) is not None}, key=_address_sort_key)
        structural_addresses = sorted(
            {dep_address for dependency in slot.structural_dependencies
             if (dep_address := address_by_slot_id.get(id(dependency))) is not None}, key=_address_sort_key)
        if not calculus_addresses and not structural_addresses:
            continue
        edges_by_address[address] = (calculus_addresses, structural_addresses)
        referenced_addresses.update(calculus_addresses)
        referenced_addresses.update(structural_addresses)

    node_addresses = sorted(set(edges_by_address) | referenced_addresses, key=_address_sort_key)
    index_by_address = {address: index for index, address in enumerate(node_addresses)}
    labels = {}
    for address in node_addresses:
        slot = slot_by_address[address]
        label = getattr(slot._value, "label", None) if slot.has_cached_value else slot.serialized_label
        if label:
            labels[str(index_by_address[address])] = label

    return {
        "nodes": [_json_node(address) for address in node_addresses],
        "edges": [
            [index_by_address[address],
             [index_by_address[dep] for dep in calculus_addresses],
             [index_by_address[dep] for dep in structural_addresses]]
            for address, (calculus_addresses, structural_addresses) in sorted(
                edges_by_address.items(), key=lambda item: _address_sort_key(item[0]))],
        "labels": labels,
    }


def collect_referenced_source_ids(serialized_blocks) -> set:
    """The set of source ids a serialized value actually cites — every ``"source"`` string reachable
    in the written object payloads. Only these belong in the top-level ``Sources`` block: a source no
    serialized value references is pure computed-attribute provenance (re-attached deterministically
    whenever the value is recomputed), so persisting it would only leave an orphan block entry."""
    referenced = set()

    def walk(node):
        if isinstance(node, dict):
            for key, value in node.items():
                if key == "source" and isinstance(value, str):
                    referenced.add(value)
                walk(value)
        elif isinstance(node, list):
            for item in node:
                walk(item)

    walk(serialized_blocks)
    return referenced


def with_sources_block(document, sources_by_id) -> dict:
    """The stamped document with its Sources block right after the version stamp, before the class blocks: each
    candidate source that a written value cites, by id order. A document whose values cite none comes back as is."""
    referenced_source_ids = collect_referenced_source_ids(document)
    sources_block = {source_id: source.to_json() for source_id, source in sorted(sources_by_id.items())
                     if source_id in referenced_source_ids}
    if not sources_block:
        return document
    return {"efootprint_version": document["efootprint_version"], "Sources": sources_block,
            **{key: value for key, value in document.items() if key != "efootprint_version"}}


def system_to_json(input_system, output_filepath=None, indent=4, save_computed_state=True):
    """Serialize a system under the minimal persistence contract: every object's inputs, the cached
    values of serialize-flagged slots (with their formulas), and the values-free calculation graph.
    Its output is the supported input to ``load_system_document``; arbitrary externally authored or untrusted
    JSON is outside the serialization contract.

    ``save_computed_state=False`` writes a pure inputs-only file (no stored values, no calculation
    graph) — for lean committed files and from-scratch rebuilds."""
    event("A system is saved to its JSON form.", lambda: {"system": input_system.id})
    narrate("The document is stamped with the library's `efootprint` version: **a later load compares it with "
            "its own to decide whether the saved values can be trusted**.",
            lambda: {"efootprint_version": efootprint.__version__})
    output_dict = {"efootprint_version": efootprint.__version__}
    sources_by_id = {}
    collected_objects = []
    narrate("`recursively_write_json_dict` writes each object reached from the system through its inputs, with "
            "its inputs and, when the computed state is saved, its serialized values. **Saving reads values and "
            "never computes them**: a value not computed yet is not written, and computes after the load.",
            lambda: {"save computed state": save_computed_state})
    recursively_write_json_dict(
        output_dict, input_system, save_computed_state, sources_by_id=sources_by_id,
        collected_objects=collected_objects)

    narrate("The Sources block keeps only the sources a written value refers to, as "
            "`collect_referenced_source_ids` finds them: a computed value gets its provenance back when it "
            "recomputes.", lambda: {"candidate sources": len(sources_by_id)})
    output_dict = with_sources_block(output_dict, sources_by_id)

    planned("object-library-picking#model-document-library:write",
            "A new object_library parameter, when given, is written under the object_library key, as "
            "object_library_to_json writes it: the library narrative's beside-models step moves here.")

    if save_computed_state:
        output_dict[CALCULATION_GRAPH_KEY] = calculation_graph_section(collected_objects)

    if output_filepath is not None:
        with open(output_filepath, "w") as file:
            file.write(json.dumps(output_dict, indent=indent))

    return output_dict


def inputs_only_document(roots) -> dict:
    """The roots and the objects their inputs reach, inputs only, stamped with the efootprint version and with the
    Sources their values cite: no computed value and no calculation graph. An object linked to a root through a
    dict, such as the group that deploys an edge device, is left out."""
    built("object-library#entry-copy:inputs-only")
    document = {"efootprint_version": efootprint.__version__}
    sources_by_id = {}
    # A queue handed in is never processed by the writer: the objects found through dict links wait in it, unwritten.
    dict_linked_objects = []
    dict_linked_object_ids = set()
    for root in roots:
        recursively_write_json_dict(
            document, root, False, dict_linked_objects, dict_linked_object_ids, sources_by_id=sources_by_id)
    return with_sources_block(document, sources_by_id)


def workspace_to_json(systems, output_filepath=None, object_library=None):
    """Writes ``systems`` in order, the first being the reference, as a workspace file: a dict whose ``models``
    key lists each system's ``system_to_json`` document. Two systems sharing a System id are refused. An
    ``object_library``, when given, is written beside the models under the ``object_library`` key, as
    ``object_library_to_json`` writes it; ``load_object_library`` reads it back from there."""
    narrate("The systems are written in order, the first the reference, each as its own `system_to_json` save: "
            "**a System id shared by two systems is refused, never renamed**, since the System id is what tells the "
            "reference from its variant once the file is loaded.",
            lambda: {"system ids": [system.id for system in systems]})
    seen_system_ids = set()
    for system in systems:
        if system.id in seen_system_ids:
            raise ValueError(f"Two systems share the System id {system.id!r}: a workspace file holds one system per "
                             f"id. Make the variant with duplicate_system(reference), which gives the copy its own "
                             f"System id.")
        seen_system_ids.add(system.id)
    built("object-library#workspace-rename:writer")
    planned("object-library-picking#workspace-libraries:every-model",
            "object_library, one library or a list of a library or None a system, goes to each system_to_json; "
            "nothing is written beside models.")
    workspace_dict = {"models": [system_to_json(system) for system in systems]}
    if object_library is not None:
        built("object-library#workspace-library:write")
        narrate("The library is written under the object_library key, beside the models and in none of them: **a "
                "library belongs to no model**, and loading the models leaves it.",
                step="hardware-library:beside-models")
        # Imported here: object_library.py builds on this module.
        from efootprint.api_utils.object_library import object_library_to_json
        workspace_dict["object_library"] = object_library_to_json(object_library)
    if output_filepath is not None:
        with open(output_filepath, "w") as file:
            file.write(json.dumps(workspace_dict, indent=4))
    return workspace_dict
