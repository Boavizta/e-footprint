from time import perf_counter
from typing import List

from efootprint.abstract_modeling_classes.conditional_inputs import dependent_inputs
from efootprint.abstract_modeling_classes.contextual_modeling_object_attribute import ContextualModelingObjectAttribute
from efootprint.abstract_modeling_classes.explainable_object_base_class import ExplainableObject
from efootprint.abstract_modeling_classes.explainable_quantity import ExplainableQuantity
from efootprint.abstract_modeling_classes.object_linked_to_modeling_obj import (
    ObjectLinkedToModelingObj, ObjectLinkedToModelingObjBase, _check_input_ownership)
from efootprint.abstract_modeling_classes.empty_explainable_object import EmptyExplainableObject
from efootprint.abstract_modeling_classes.input_values import input_values_match
from efootprint.abstract_modeling_classes.modeling_object import (
    ModelingObject, get_instance_attributes, pull_guard_slots)
from efootprint.abstract_modeling_classes.reactive_core import (
    collect_invalidated_slots, computed_slots, invalidate, prune_stale_computed_dict_keys, slot_of_attached_value)
from efootprint.logger import logger
from efootprint.narrate import narrate, built


class ModelingUpdate:
    """A transactional model update: its changes apply whole, or the model is restored.

    ``eager_outputs`` configures what recomputes at update time, as (modeling object, attribute name)
    pairs. By default, ordinary computations remain void until read. Validation slots the change
    invalidated always recompute, whatever the eager set."""

    def __init__(self, changes_list: List[List[ObjectLinkedToModelingObj | list | dict]],
                 eager_outputs: list | tuple | None = None):
        start = perf_counter()
        self.eager_outputs = eager_outputs
        self.changes_list = changes_list
        self.parse_changes_list()
        self.newly_linked_mod_objs = self.collect_newly_linked_mod_objs()

        changed_inputs = {(old_value.modeling_obj_container, old_value.attr_name_in_mod_obj_container)
                          for old_value, new_value in self.changes_list}
        narrate("The slot of each replaced value is found by `slot_of_attached_value` **before the value "
                "detaches**: these are the nodes the wave starts from.",
                lambda: {"changed inputs": sorted(attribute for _, attribute in changed_inputs)})
        self.changed_slots = [slot_of_attached_value(old_value) for old_value, new_value in self.changes_list]

        with collect_invalidated_slots() as visited_slots:
            self.apply_changes()
            invalidate(*self.changed_slots)
            narrate("`invalidate` runs the deletion wave: **the changed slots and every slot that read them, "
                    "transitively, lose their cached value**. Nothing is recomputed yet.",
                    lambda: {"slots voided": sorted(slot.name for slot in visited_slots)})

        try:
            narrate("With the whole batch in place, each changed input, and each input whose allowed values "
                    "depend on one, is **checked against its authorized values**.")
            for owner, attribute in changed_inputs | dependent_inputs(changed_inputs):
                owner.check_belonging_to_authorized_values(attribute)

            self.pull_eagerly(visited_slots)
        except Exception as e:
            logger.error("An error occurred during attribute recomputation. Resetting to previous values.")
            self.rollback(visited_slots)
            e.args = (f"Error occurred while computing changes. All changes have been reset."
                      f"\nOriginal error:\n {e}",) + e.args[1:]
            raise e

        elapsed_ms = round(1000 * (perf_counter() - start), 1)
        logger.info(
            "%s changes affected %s reactive slots in %s ms.",
            len(self.changes_list), len(visited_slots), elapsed_ms,
        )

    def parse_changes_list(self):
        narrate("Each change is **checked and normalized before anything moves**: a list, a dict or a modeling "
                "object is wrapped in the container that links it to its owner, and a change to an equal value "
                "is dropped. Numeric input ownership follows releases and attachments in application order.",
                lambda: {"changes": len(self.changes_list)})
        indexes_to_skip = []
        index = 0
        while index < len(self.changes_list):
            old_value, new_value = self.changes_list[index]
            assert isinstance(old_value, ObjectLinkedToModelingObjBase), \
                              f"{old_value} should be an ObjectLinkedToModelingObjBase but is of type {type(old_value)}"
            if new_value is None:
                assert isinstance(old_value, ExplainableObject)
                new_value = EmptyExplainableObject()
                self.changes_list[index][1] = new_value

            mod_obj_container = old_value.modeling_obj_container
            mod_obj_container.check_input_value(
                old_value.attr_name_in_mod_obj_container, new_value, replaced_value=old_value)

            if isinstance(new_value, list):
                from efootprint.abstract_modeling_classes.list_linked_to_modeling_obj import ListLinkedToModelingObj
                self.changes_list[index][1] = ListLinkedToModelingObj(new_value)
            if isinstance(new_value, dict):
                from efootprint.abstract_modeling_classes.explainable_object_dict import ExplainableObjectDict as EOD
                if not isinstance(new_value, EOD):
                    dict_class = type(old_value) if isinstance(old_value, EOD) else EOD
                    self.changes_list[index][1] = dict_class(new_value)
            if isinstance(new_value, ModelingObject):
                self.changes_list[index][1] = ContextualModelingObjectAttribute(new_value)
                if old_value.attr_name_in_mod_obj_container in mod_obj_container.attribute_update_entanglements:
                    changes_to_add = mod_obj_container.attribute_update_entanglements[
                        old_value.attr_name_in_mod_obj_container]([old_value, new_value])
                    self.changes_list += changes_to_add

            if not isinstance(self.changes_list[index][1], ObjectLinkedToModelingObjBase):
                raise ValueError(
                    f"New e-footprint attributes should be ObjectLinkedToModelingObjBase,"
                    f" got {old_value} of type {type(old_value)} trying to be set to an object "
                    f"of type {type(new_value)}")

            values_are_equal = input_values_match(old_value, new_value)
            if values_are_equal and isinstance(old_value, dict) and isinstance(new_value, dict):
                # dict equality ignores key order, but order is meaningful for ExplainableObjectDicts
                # (e.g. usage journey step order), so a pure reorder is a real change, not a no-op.
                values_are_equal = list(old_value.keys()) == list(new_value.keys())
            if values_are_equal:
                if old_value is new_value:
                    logger.warning(
                        f"{old_value.id} is updated to itself. "
                        f"It happens when using my_mod_obj.list_attribute += other list syntax. "
                        f"Otherwise this is surprising, you might want to double check your action. "
                        f"The update will be skipped.")
                else:
                    logger.warning(
                        f"{old_value.id} is updated to a value equal to its current one. "
                        f"The update will be skipped.")
                indexes_to_skip.append(index)
            index += 1

        for index in sorted(indexes_to_skip, reverse=True):
            del self.changes_list[index]
        built("agent-guidance-modeling-recipes#reject-reused-assumption:check-before-apply")
        projected_owners = {}
        for old_value, new_value in self.changes_list:
            destination = (old_value.modeling_obj_container, old_value.attr_name_in_mod_obj_container)
            released_values = dict.values(old_value) if isinstance(old_value, dict) else (old_value,)
            for value in released_values:
                if isinstance(value, ExplainableQuantity):
                    projected_owners[id(value)] = (None, None)
            attached_values = dict.values(new_value) if isinstance(new_value, dict) else (new_value,)
            for value in attached_values:
                if isinstance(value, ExplainableQuantity):
                    current_owner = projected_owners.get(
                        id(value), (value.modeling_obj_container, value.attr_name_in_mod_obj_container))
                    _check_input_ownership(value, current_owner, destination)
                    projected_owners[id(value)] = destination

    def apply_changes(self):
        narrate("**Every change is applied before anything recomputes**: each old value detaches and the new "
                "one attaches at the same owner and attribute.")
        for old_value, new_value in self.changes_list:
            old_value.replace_in_mod_obj_container_without_recomputation(new_value)

    def collect_newly_linked_mod_objs(self) -> list:
        """What a change links into the model: a replaced single link, added list members, added dict keys."""
        narrate("The objects the changes link into the model are collected **with everything they point to**: "
                "their slots were never computed, so no wave can reach their guards.")
        from efootprint.abstract_modeling_classes.explainable_object_dict import ExplainableObjectDict

        def unwrap(value):
            return value._value if isinstance(value, ContextualModelingObjectAttribute) else value

        directly_added = []
        for old_value, new_value in self.changes_list:
            if isinstance(new_value, ContextualModelingObjectAttribute):
                directly_added.append(unwrap(new_value))
            elif isinstance(new_value, list):
                old_ids = {elt.id for elt in old_value} if isinstance(old_value, list) else set()
                directly_added += [unwrap(elt) for elt in new_value if elt.id not in old_ids]
            elif isinstance(new_value, ExplainableObjectDict):
                old_ids = {key.id for key in dict.keys(old_value)
                           if isinstance(key, ModelingObject)} if isinstance(old_value, dict) else set()
                directly_added += [unwrap(key) for key in dict.keys(new_value)
                                   if isinstance(key, ModelingObject) and key.id not in old_ids]

        collected = {}
        objects_to_visit = directly_added
        while objects_to_visit:
            mod_obj = objects_to_visit.pop()
            if mod_obj.id in collected:
                continue
            collected[mod_obj.id] = mod_obj
            objects_to_visit += [unwrap(linked_obj) for linked_obj in mod_obj.mod_obj_attributes]
            for dict_attr in get_instance_attributes(mod_obj, ExplainableObjectDict).values():
                objects_to_visit += [unwrap(key) for key in dict.keys(dict_attr) if isinstance(key, ModelingObject)]
        return list(collected.values())

    def pull_guard_slots_of_newly_linked_objects(self):
        """Guard slots exist to reject invalid states, but a newly linked object's guards have never
        been computed: they have no dependency edges yet, so no invalidation wave can reach them and
        neither the wave-visited guard pull nor the footprint cone would run them. Pull them all
        explicitly (already-cached ones return instantly), so an invalid new link fails at update
        time exactly like an invalid input edit."""
        for mod_obj in self.newly_linked_mod_objs:
            for name, descriptor in computed_slots(mod_obj.efootprint_class).items():
                if descriptor.guard:
                    getattr(mod_obj, name)

    def pull_eagerly(self, visited_slots) -> int:
        """Returns the number of slots affected by the wave."""
        prune_stale_computed_dict_keys(visited_slots)
        narrate("**Guards run at update time**: `pull_guard_slots` recomputes every guard the wave voided, then "
                "every guard of a newly linked object is pulled, so an invalid state fails here.")
        pull_guard_slots(visited_slots)
        self.pull_guard_slots_of_newly_linked_objects()
        narrate("**Ordinary computations stay void until read**, unless the caller named eager outputs, which "
                "are pulled now.", lambda: {"eager outputs": len(self.eager_outputs or [])})
        if self.eager_outputs is not None:
            for mod_obj, attr_name in self.eager_outputs:
                getattr(mod_obj, attr_name)
        return len(visited_slots)

    def rollback(self, forward_visited_slots=frozenset()):
        """The guards the forward wave visited are re-validated too: a guard that failed recorded no read of
        the input that made it fail, so the rollback wave cannot reach it, and left void it would let the
        same invalid edit through."""
        narrate("A failure **restores the model**: every change is applied backwards, the wave runs again and "
                "the guards are pulled on the restored state, before the error is raised.")
        # The rejected links are undone: their objects are detached again, so re-pulling their guard
        # slots would re-raise the very error being rolled back.
        self.newly_linked_mod_objs = []
        with collect_invalidated_slots() as visited_slots:
            for old_value, new_value in self.changes_list:
                new_value.replace_in_mod_obj_container_without_recomputation(old_value)
            invalidate(*self.changed_slots)
        self.pull_eagerly(forward_visited_slots | visited_slots)

    @property
    def old_sourcevalues(self):
        return [old_value for old_value, new_value in self.changes_list if isinstance(old_value, ExplainableObject)]

    @property
    def new_sourcevalues(self):
        return [new_value for old_value, new_value in self.changes_list if isinstance(old_value, ExplainableObject)]
