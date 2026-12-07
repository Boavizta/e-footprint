import operator
import unittest
from unittest.mock import MagicMock, patch

import pytest

from comprehension_harness.python.declare import titled
from efootprint.abstract_modeling_classes.contextual_modeling_object_attribute import ContextualModelingObjectDictKey
from efootprint.abstract_modeling_classes.explainable_object_base_class import ExplainableObject
from efootprint.abstract_modeling_classes.explainable_object_dict import (
    ExplainableObjectDict, WeightedExplainableObjectDict, to_weighted_explainable_object_dict)
from efootprint.abstract_modeling_classes.explainable_quantity import ExplainableQuantity
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.abstract_modeling_classes.empty_explainable_object import EmptyExplainableObject
from efootprint.abstract_modeling_classes.modeling_object import ModelingObject
from efootprint.abstract_modeling_classes.modeling_update import ModelingUpdate
from efootprint.abstract_modeling_classes.reactive_core import computed_attribute, computed_dict
from efootprint.constants.sources import Sources
from efootprint.constants.units import u
from tests.utils import attach_input, create_mod_obj_mock


class ModelingObjectForContainerTest(ModelingObject):
    default_values = {}
    calculated_attributes = ["calculated_dict"]

    def __init__(self, name):
        super().__init__(name)
        self.attr_name = None
        self.other_attr = None
        self.calculated_dict = ExplainableObjectDict()


    @property
    def systems(self):
        return []


class ModelingObjectWithInputDictForContainerTest(ModelingObject):
    default_values = {}

    def __init__(self, name, input_dict: ExplainableObjectDict = None):
        super().__init__(name)
        self.input_dict = ExplainableObjectDict(input_dict or {})


    @property
    def systems(self):
        return []


class ModelingObjectWithKeyLocalInputDictForContainerTest(ModelingObject):
    default_values = {}

    def __init__(
            self, name, first_child: ModelingObject, second_child: ModelingObject,
            input_dict: ExplainableObjectDict):
        super().__init__(name)
        self.first_child = first_child
        self.second_child = second_child
        self.input_dict = input_dict

    @computed_attribute
    def first_weight(self):
        return self.input_dict[self.first_child].copy().set_label("First weight")

    @computed_attribute
    def second_weight(self):
        return self.input_dict[self.second_child].copy().set_label("Second weight")

    @property
    def systems(self):
        return []


class ModelingObjectWithComputedDictForContainerTest(ModelingObject):
    default_values = {}

    def __init__(self, name, keys: list[ModelingObject]):
        super().__init__(name)
        self.keys = keys

    @computed_dict(keys="keys")
    def computed_values(self, key):
        return SourceValue(1 * u.dimensionless, label=f"{key.name} computed value")

    @property
    def systems(self):
        return []


@titled("agent-guidance-modeling-recipes#reject-reused-assumption: Adding a dictionary key with a reused SourceValue preserves the original dictionary and both owners")
def test_reused_source_value_does_not_replace_input_dict():
    source_key = ModelingObject("Source key")
    existing_key = ModelingObject("Existing key")
    new_key = ModelingObject("New key")
    source = ModelingObjectWithInputDictForContainerTest("Source", {
        source_key: SourceValue(1 * u.dimensionless)})
    destination = ModelingObjectWithInputDictForContainerTest("Destination", {
        existing_key: SourceValue(2 * u.dimensionless)})
    original_dict = destination.input_dict
    original_value = original_dict[existing_key]
    reused = source.input_dict[source_key]

    with pytest.raises(PermissionError):
        destination.input_dict[new_key] = reused

    assert destination.input_dict is original_dict
    assert list(original_dict) == [existing_key]
    assert original_dict[existing_key] is original_value
    assert original_value.modeling_obj_container is destination
    assert source.input_dict[source_key] is reused
    assert reused.modeling_obj_container is source
    assert original_dict.modeling_obj_container is destination
    destination.input_dict[new_key] = reused.copy()
    assert destination.input_dict[new_key].value == reused.value
    assert destination.input_dict[new_key].modeling_obj_container is destination


class TestExplainableObjectDict(unittest.TestCase):

    def setUp(self):
        self.mock_modeling_obj = create_mod_obj_mock(ModelingObject, name="mock_modeling_obj", id="mock_id")

        self.mock_explainable_obj = MagicMock(spec=ExplainableObject)
        self.mock_explainable_obj.id = "mock_explainable_id"
        self.mock_explainable_obj.to_json.return_value = {"key": "value"}

        self.mock_empty_obj = MagicMock(spec=EmptyExplainableObject)
        self.mock_empty_obj.id = "empty_obj_id"

        self.dict_obj = ExplainableObjectDict()

    def test_initialization(self):
        self.assertIsNone(self.dict_obj.modeling_obj_container)
        self.assertIsNone(self.dict_obj.attr_name_in_mod_obj_container)
        self.assertEqual(len(self.dict_obj), 0)

    def test_set_modeling_obj_container(self):
        self.dict_obj.set_modeling_obj_container(self.mock_modeling_obj, "attr_name")

        self.assertEqual(self.dict_obj.modeling_obj_container, self.mock_modeling_obj)
        self.assertEqual(self.dict_obj.attr_name_in_mod_obj_container, "attr_name")

        # Test setting a conflicting modeling object
        other_mock_modeling_obj = create_mod_obj_mock(ModelingObject, name="other_mock_modeling_obj", id="other_mock_id")

        with self.assertRaises(PermissionError):
            self.dict_obj.set_modeling_obj_container(other_mock_modeling_obj, "another_attr")

    def test_all_ancestors_with_id(self):
        child_obj = MagicMock(spec=ExplainableObject)
        child_obj.all_ancestors_with_id = [MagicMock(id="ancestor_1"), MagicMock(id="ancestor_2")]
        child_obj2 = MagicMock(spec=ExplainableObject)
        child_obj2.all_ancestors_with_id = [MagicMock(id="ancestor_1"), MagicMock(id="ancestor_3")]
        self.dict_obj["child"] = child_obj
        self.dict_obj["child2"] = child_obj2

        ancestors = self.dict_obj.all_ancestors_with_id
        self.assertEqual(len(ancestors), 3)
        self.assertEqual(["ancestor_1", "ancestor_2", "ancestor_3"], [a.id for a in ancestors])

    def test_setitem_with_valid_value(self):
        self.dict_obj.set_modeling_obj_container(self.mock_modeling_obj, "attr_name")
        self.dict_obj["key"] = self.mock_explainable_obj

        self.assertIn("key", self.dict_obj)
        self.mock_explainable_obj.set_modeling_obj_container.assert_called_with(
            new_modeling_obj_container=self.mock_modeling_obj, attr_name="attr_name"
        )

    def test_setitem_with_invalid_value(self):
        with self.assertRaises(ValueError):
            self.dict_obj["key"] = "Invalid value"

    def test_set_modeling_obj_container_registers_and_unregisters_modeling_object_keys(self):
        modeled_key = create_mod_obj_mock(ModelingObject, name="tracked_key", id="tracked_key")
        self.dict_obj[modeled_key] = SourceValue(1 * u.dimensionless, label="tracked value")

        self.assertEqual([], modeled_key.explainable_object_dicts_containers)

        self.dict_obj.set_modeling_obj_container(self.mock_modeling_obj, "attr_name")
        self.assertEqual([self.dict_obj], modeled_key.explainable_object_dicts_containers)

        self.dict_obj.set_modeling_obj_container(None, None)
        self.assertEqual([], modeled_key.explainable_object_dicts_containers)

    def test_delitem_unregisters_modeling_object_keys_and_unlinks_removed_values(self):
        modeled_key = create_mod_obj_mock(
            ModelingObject, name="tracked_key_for_deletion", id="tracked_key_for_deletion")
        tracked_value = SourceValue(2 * u.dimensionless, label="tracked deletion value")
        self.dict_obj.set_modeling_obj_container(self.mock_modeling_obj, "attr_name")
        self.dict_obj[modeled_key] = tracked_value

        del self.dict_obj[modeled_key]

        self.assertEqual([], modeled_key.explainable_object_dicts_containers)
        self.assertIsNone(tracked_value.modeling_obj_container)
        self.assertIsNone(tracked_value.attr_name_in_mod_obj_container)

    def test_clear_unregisters_all_modeling_object_keys(self):
        first_key = create_mod_obj_mock(ModelingObject, name="first_tracked_key", id="first_tracked_key")
        second_key = create_mod_obj_mock(ModelingObject, name="second_tracked_key", id="second_tracked_key")
        self.dict_obj.set_modeling_obj_container(self.mock_modeling_obj, "attr_name")
        self.dict_obj[first_key] = SourceValue(1 * u.dimensionless, label="first clear value")
        self.dict_obj[second_key] = SourceValue(2 * u.dimensionless, label="second clear value")

        self.dict_obj.clear()

        self.assertEqual([], first_key.explainable_object_dicts_containers)
        self.assertEqual([], second_key.explainable_object_dicts_containers)
        self.assertEqual(0, len(self.dict_obj))

    def test_detached_dict_does_not_unlink_already_modeled_values(self):
        real_modeling_obj = ModelingObjectForContainerTest("real_modeling_obj")
        modeled_value = ExplainableQuantity(3 * u.dimensionless, label="modeled value")
        modeled_value.set_modeling_obj_container(real_modeling_obj, "attr_name")
        modeled_child = ExplainableQuantity(
            6 * u.dimensionless, label="modeled child", left_parent=modeled_value, operator="duplicate")
        modeled_child.set_modeling_obj_container(real_modeling_obj, "other_attr")

        detached_dict = ExplainableObjectDict()
        detached_dict["preserved"] = modeled_value

        self.assertEqual(real_modeling_obj, modeled_value.modeling_obj_container)
        self.assertEqual("attr_name", modeled_value.attr_name_in_mod_obj_container)
        self.assertEqual([modeled_value], modeled_child.direct_ancestors_with_id)

    def test_to_json(self):
        self.dict_obj[self.mock_modeling_obj] = self.mock_explainable_obj
        json_output = self.dict_obj.to_json()
        self.assertEqual(json_output, {"mock_id": {"key": "value"}})

    def test_repr(self):
        self.dict_obj[self.mock_modeling_obj] = self.mock_explainable_obj
        repr_output = repr(self.dict_obj)
        self.assertTrue("mock_id" in repr_output)

    def test_str(self):
        mock_modeling_obj = create_mod_obj_mock(
            ModelingObject, name="mock_modeling_obj", id="mock_modeling_obj_id", class_as_simple_str="ModelingObject"
        )
        self.dict_obj[mock_modeling_obj] = self.mock_explainable_obj
        str_output = str(self.dict_obj)
        self.assertTrue("mock_modeling_obj_id" in str_output)
        self.assertTrue("mock_modeling_obj" in str_output)
        self.assertTrue("ModelingObject" in str_output)

class TestExplainableObjectDictLifecycle(unittest.TestCase):

    def test_unattached_dict_is_passive(self):
        d = ExplainableObjectDict()
        self.assertFalse(d._mutations_are_transactional)

    def test_dict_attached_to_live_owner_is_transactional(self):
        owner = ModelingObjectWithInputDictForContainerTest("live dict owner")
        d = ExplainableObjectDict()
        d.set_modeling_obj_container(owner, "input_dict")
        self.assertTrue(d._mutations_are_transactional)

    def test_no_trigger_setitem_stores_value(self):
        d = ExplainableObjectDict()
        val = SourceValue(1 * u.dimensionless)
        d["key"] = val
        self.assertIs(d["key"], val)

    def test_no_trigger_setitem_replaces_existing_key(self):
        d = ExplainableObjectDict()
        val1 = SourceValue(1 * u.dimensionless)
        val2 = SourceValue(2 * u.dimensionless)
        d["key"] = val1
        d["key"] = val2
        self.assertIs(d["key"], val2)

    def test_no_trigger_delitem_removes_key(self):
        d = ExplainableObjectDict()
        val = SourceValue(1 * u.dimensionless)
        d["key"] = val
        del d["key"]
        self.assertNotIn("key", d)

    def test_init_with_input_dict_is_passive_while_unattached(self):
        val = SourceValue(5 * u.dimensionless)
        d = ExplainableObjectDict({"k": val})
        self.assertIs(d["k"], val)
        self.assertFalse(d._mutations_are_transactional)

    def test_dict_linked_to_live_modeling_object_is_transactional(self):
        real_obj = ModelingObjectForContainerTest("test_obj")
        d = ExplainableObjectDict()
        d.set_modeling_obj_container(real_obj, "attr_name")
        self.assertTrue(d._mutations_are_transactional)

    def test_computed_facade_ior_accepts_augmented_attribute_writeback(self):
        """Test computed-facade union assignment writes through its descriptor without raising."""
        key = ModelingObjectForContainerTest("computed facade key")
        owner = ModelingObjectWithComputedDictForContainerTest("computed facade owner", [key])
        facade = owner.computed_values
        replacement = SourceValue(2 * u.dimensionless, label="replacement computed value")

        with patch("efootprint.abstract_modeling_classes.modeling_update.ModelingUpdate") as update_spy:
            owner.computed_values |= {key: replacement}

        update_spy.assert_not_called()
        self.assertIs(facade, owner.computed_values)
        self.assertIs(replacement, owner.computed_values[key])


class TestExplainableObjectDictStructuralContext(unittest.TestCase):

    def test_structural_input_dict_populates_contextual_containers(self):
        child_a = ModelingObjectForContainerTest("child_a")
        child_b = ModelingObjectForContainerTest("child_b")
        owner = ModelingObjectWithInputDictForContainerTest(
            "owner_with_input_dict",
            input_dict={
                child_a: SourceValue(1 * u.dimensionless, label="child a count"),
                child_b: SourceValue(2 * u.dimensionless, label="child b count"),
            },
        )

        self.assertEqual([owner], child_a.modeling_obj_containers)
        self.assertEqual([owner], child_b.modeling_obj_containers)
        contextual_link = next(
            container for container in child_a.contextual_modeling_obj_containers
            if isinstance(container, ContextualModelingObjectDictKey))
        self.assertIs(owner, contextual_link.modeling_obj_container)
        self.assertEqual("input_dict", contextual_link.attr_name_in_mod_obj_container)
        self.assertIs(owner.input_dict, contextual_link.dict_container)
        self.assertIs(child_a, contextual_link.key_in_dict)

    def test_calculated_dict_does_not_populate_contextual_containers(self):
        impacted_object = ModelingObjectForContainerTest("impacted_object")
        owner = ModelingObjectForContainerTest("owner_with_calculated_dict")

        owner.calculated_dict = ExplainableObjectDict({
            impacted_object: SourceValue(1 * u.concurrent, label="calculated value")})

        self.assertEqual([], impacted_object.modeling_obj_containers)
        self.assertEqual([owner.calculated_dict], impacted_object.explainable_object_dicts_containers)

    def test_replacing_structural_dict_updates_contextual_containers(self):
        old_child = ModelingObjectForContainerTest("old_child")
        new_child = ModelingObjectForContainerTest("new_child")
        owner = ModelingObjectWithInputDictForContainerTest(
            "owner_for_replacement",
            input_dict={old_child: SourceValue(1 * u.dimensionless, label="old child count")},
        )

        attach_input(owner, "input_dict", ExplainableObjectDict({
            new_child: SourceValue(2 * u.dimensionless, label="new child count")}))

        self.assertEqual([], old_child.modeling_obj_containers)
        self.assertEqual([owner], new_child.modeling_obj_containers)

    def test_structural_dict_entry_insertion_and_removal_keep_contextual_containers_in_sync(self):
        existing_child = ModelingObjectForContainerTest("existing_child")
        inserted_child = ModelingObjectForContainerTest("inserted_child")
        owner = ModelingObjectWithInputDictForContainerTest(
            "owner_for_mutation",
            input_dict={existing_child: SourceValue(1 * u.dimensionless, label="existing child count")},
        )

        owner.input_dict._set_entry_passively(
            inserted_child, SourceValue(3 * u.dimensionless, label="inserted child count"))
        self.assertEqual([owner], inserted_child.modeling_obj_containers)

        owner.input_dict._drop_entry_passively(inserted_child)
        self.assertEqual([], inserted_child.modeling_obj_containers)

    def test_detaching_structural_dict_removes_key_contextual_containers(self):
        """Regression: set_modeling_obj_container(None, None) used to only zero the stale
        container's fields instead of removing it from the key's list, leaving zombie
        ContextualModelingObjectDictKey entries behind on every apply/revert cycle inside
        ModelingUpdate."""
        child = ModelingObjectForContainerTest("child_for_detach_check")
        owner = ModelingObjectWithInputDictForContainerTest(
            "owner_for_detach_check",
            input_dict={child: SourceValue(1 * u.dimensionless, label="child count")},
        )

        self.assertEqual(
            1,
            sum(
                isinstance(c, ContextualModelingObjectDictKey)
                for c in child.contextual_modeling_obj_containers
            ),
        )

        # Simulate the apply/revert/apply cycle that ModelingUpdate performs when swapping
        # the dict in and out of its container during sort logic.
        owner.input_dict.set_modeling_obj_container(None, None)
        owner.input_dict.set_modeling_obj_container(owner, "input_dict")
        owner.input_dict.set_modeling_obj_container(None, None)

        self.assertEqual(
            [],
            [c for c in child.contextual_modeling_obj_containers
             if isinstance(c, ContextualModelingObjectDictKey)],
        )

        owner.input_dict.set_modeling_obj_container(owner, "input_dict")
        dict_key_containers = [
            c for c in child.contextual_modeling_obj_containers
            if isinstance(c, ContextualModelingObjectDictKey)
        ]
        self.assertEqual(1, len(dict_key_containers))
        live = dict_key_containers[0]
        self.assertIs(owner, live.modeling_obj_container)
        self.assertEqual("input_dict", live.attr_name_in_mod_obj_container)
        self.assertIs(owner.input_dict, live.dict_container)

    def test_triggered_existing_entry_update_on_structural_dict_replaces_value(self):
        existing_child = ModelingObjectForContainerTest("existing_child_for_update")
        owner = ModelingObjectWithInputDictForContainerTest(
            "owner_for_existing_entry_update",
            input_dict={existing_child: SourceValue(1 * u.dimensionless, label="initial child count")},
        )

        owner.input_dict[existing_child] = SourceValue(3 * u.dimensionless, label="updated child count")

        self.assertEqual(3, owner.input_dict[existing_child].value.magnitude)
        self.assertEqual(owner, owner.input_dict[existing_child].modeling_obj_container)
        self.assertEqual("input_dict", owner.input_dict[existing_child].attr_name_in_mod_obj_container)

    @staticmethod
    def _public_mutation_case(prefix, operation):
        first_key = ModelingObjectForContainerTest(f"{prefix} first key")
        second_key = ModelingObjectForContainerTest(f"{prefix} second key")
        third_key = ModelingObjectForContainerTest(f"{prefix} third key")
        first_value = SourceValue(1 * u.dimensionless, label=f"{prefix} first value")
        second_value = SourceValue(2 * u.dimensionless, label=f"{prefix} second value")
        third_value = SourceValue(3 * u.dimensionless, label=f"{prefix} third value")
        cases = {
            "set_new": (
                lambda values: operator.setitem(values, third_key, third_value),
                [(first_key, first_value), (second_key, second_value), (third_key, third_value)], 1),
            "set_existing": (
                lambda values: operator.setitem(values, first_key, third_value),
                [(first_key, third_value), (second_key, second_value)], 1),
            "update": (
                lambda values: values.update({first_key: third_value, third_key: first_value}),
                [(first_key, third_value), (second_key, second_value), (third_key, first_value)], 1),
            "delitem": (
                lambda values: operator.delitem(values, second_key), [(first_key, first_value)], 1),
            "pop": (lambda values: values.pop(second_key), [(first_key, first_value)], 1),
            "popitem": (lambda values: values.popitem(), [(first_key, first_value)], 1),
            "clear": (lambda values: values.clear(), [], 1),
            "setdefault_new": (
                lambda values: values.setdefault(third_key, third_value),
                [(first_key, first_value), (second_key, second_value), (third_key, third_value)], 1),
            "setdefault_existing": (
                lambda values: values.setdefault(first_key, third_value),
                [(first_key, first_value), (second_key, second_value)], 0),
            "ior": (
                lambda values: operator.ior(values, {third_key: third_value}),
                [(first_key, first_value), (second_key, second_value), (third_key, third_value)], 1),
        }
        mutate, expected, live_update_count = cases[operation]
        initial = [(first_key, first_value), (second_key, second_value)]
        return (
            initial, mutate, expected, live_update_count,
            [first_key, second_key, third_key], [first_value, second_value, third_value])

    def test_every_public_mutator_is_passive_unattached_and_transactional_when_live(self):
        """Test every public dict mutator across the passive and live lifecycle states."""
        operations = (
            "set_new", "set_existing", "update", "delitem", "pop", "popitem", "clear", "setdefault_new",
            "setdefault_existing", "ior")
        for live in (False, True):
            for operation in operations:
                with self.subTest(live=live, operation=operation):
                    prefix = f"{'live' if live else 'passive'} {operation}"
                    initial, mutate, expected, live_updates, all_keys, all_values = self._public_mutation_case(
                        prefix, operation)
                    owner = ModelingObjectWithInputDictForContainerTest(
                        f"{prefix} owner", ExplainableObjectDict(dict(initial))) if live else None
                    input_dict = owner.input_dict if live else ExplainableObjectDict(dict(initial))

                    with patch(
                            "efootprint.abstract_modeling_classes.modeling_update.ModelingUpdate",
                            wraps=ModelingUpdate) as update_spy:
                        mutate(input_dict)

                    current = owner.input_dict if live else input_dict
                    self.assertEqual(live_updates if live else 0, update_spy.call_count)
                    self.assertEqual(expected, list(dict.items(current)))
                    expected_keys = [key for key, _ in expected]
                    expected_values = [value for _, value in expected]
                    for key in all_keys:
                        is_retained = any(key is expected_key for expected_key in expected_keys)
                        self.assertEqual([owner] if live and is_retained else [], key.modeling_obj_containers)
                    for value in all_values:
                        is_retained = any(value is expected_value for expected_value in expected_values)
                        self.assertIs(
                            owner if live and is_retained else None, value.modeling_obj_container)

    def test_live_ior_attribute_syntax_launches_only_the_container_update(self):
        """Test live dict augmented assignment does not launch a second attribute update."""
        first_key = ModelingObjectForContainerTest("dict ior first key")
        second_key = ModelingObjectForContainerTest("dict ior second key")
        owner = ModelingObjectWithInputDictForContainerTest(
            "dict ior owner", {first_key: SourceValue(1 * u.dimensionless, label="first count")})

        with patch(
                "efootprint.abstract_modeling_classes.modeling_update.ModelingUpdate",
                wraps=ModelingUpdate) as update_spy:
            owner.input_dict |= {second_key: SourceValue(2 * u.dimensionless, label="second count")}

        self.assertEqual(1, update_spy.call_count)
        self.assertEqual([first_key, second_key], list(owner.input_dict))

    def test_passive_entry_mutation_launches_no_update_and_keeps_relationships_in_sync(self):
        """Test passive dict entry mutation launches no update and preserves relationship links."""
        child = ModelingObjectForContainerTest("passive dict child")
        owner = ModelingObjectWithInputDictForContainerTest("passive dict owner", input_dict={})
        weight = SourceValue(4 * u.dimensionless, label="passive count")

        with patch("efootprint.abstract_modeling_classes.modeling_update.ModelingUpdate") as update_spy:
            owner.input_dict._set_entry_passively(child, weight)
            owner.input_dict._drop_entry_passively(child)

        update_spy.assert_not_called()
        self.assertEqual({}, owner.input_dict)
        self.assertEqual([], child.modeling_obj_containers)
        self.assertIsNone(weight.modeling_obj_container)

    def test_value_only_update_preserves_untouched_key_cache(self):
        """Test value-only update invalidates the changed key without replacing the input dict."""
        first_child = ModelingObjectForContainerTest("key-local first child")
        second_child = ModelingObjectForContainerTest("key-local second child")
        owner = ModelingObjectWithKeyLocalInputDictForContainerTest(
            "key-local owner",
            first_child,
            second_child,
            ExplainableObjectDict({
                first_child: SourceValue(1 * u.dimensionless, label="first weight"),
                second_child: SourceValue(2 * u.dimensionless, label="second weight"),
            }),
        )
        input_dict = owner.input_dict
        _ = owner.first_weight
        _ = owner.second_weight

        with patch(
                "efootprint.abstract_modeling_classes.modeling_update.ModelingUpdate",
                wraps=ModelingUpdate) as update_spy:
            owner.input_dict.update({
                first_child: SourceValue(3 * u.dimensionless, label="updated first weight")})

        self.assertEqual(1, update_spy.call_count)
        self.assertIs(input_dict, owner.input_dict)
        self.assertIsNone(type(owner).first_weight.peek(owner))
        self.assertIsNotNone(type(owner).second_weight.peek(owner))


class TestToWeightedExplainableObjectDict(unittest.TestCase):

    def setUp(self):
        self.key_a = create_mod_obj_mock(ModelingObject, name="key_a", id="key_a")
        self.key_b = create_mod_obj_mock(ModelingObject, name="key_b", id="key_b")

    def test_none_returns_empty_weighted_explainable_object_dict(self):
        result = to_weighted_explainable_object_dict(None)
        self.assertIsInstance(result, WeightedExplainableObjectDict)
        self.assertEqual({}, result)

    def test_list_entries_get_weight_one_and_duplicates_accumulate(self):
        result = to_weighted_explainable_object_dict([self.key_a, self.key_b, self.key_b])
        self.assertEqual([self.key_a, self.key_b], list(result.keys()))
        self.assertEqual(1, result[self.key_a].value.magnitude)
        self.assertEqual(2, result[self.key_b].value.magnitude)
        self.assertTrue(result[self.key_b].value.check("[]"))

    def test_plain_number_values_are_wrapped_as_dimensionless_hypothesis_source_values(self):
        result = to_weighted_explainable_object_dict({self.key_a: 3, self.key_b: 0.5})
        self.assertIsInstance(result[self.key_a], SourceValue)
        self.assertEqual(3, result[self.key_a].value.magnitude)
        self.assertEqual(0.5, result[self.key_b].value.magnitude)
        self.assertTrue(result[self.key_a].value.check("[]"))
        self.assertEqual(Sources.HYPOTHESIS, result[self.key_a].source)

    def test_explainable_object_values_are_passed_through_unchanged(self):
        weight = SourceValue(4 * u.dimensionless, label="hand-declared weight")
        result = to_weighted_explainable_object_dict({self.key_a: weight})
        self.assertIs(weight, result[self.key_a])
        self.assertEqual("hand-declared weight", result[self.key_a].label)

    def test_weight_label_is_applied_to_wrapped_values_only(self):
        passthrough_weight = SourceValue(4 * u.dimensionless, label="my own label")
        result = to_weighted_explainable_object_dict(
            {self.key_a: 2, self.key_b: passthrough_weight}, weight_label="Times per step")
        self.assertEqual("Times per step", result[self.key_a].label)
        self.assertEqual("my own label", result[self.key_b].label)

    def test_zero_weight_is_accepted(self):
        result = to_weighted_explainable_object_dict({self.key_a: 0})
        self.assertEqual(0, result[self.key_a].value.magnitude)

    def test_negative_plain_number_raises(self):
        with self.assertRaises(ValueError) as ctx:
            to_weighted_explainable_object_dict({self.key_a: -1})
        self.assertIn("non-negative", str(ctx.exception))

    def test_negative_explainable_object_raises(self):
        with self.assertRaises(ValueError):
            to_weighted_explainable_object_dict({self.key_a: SourceValue(-2 * u.dimensionless)})

    def test_non_dimensionless_explainable_object_raises(self):
        with self.assertRaises(ValueError) as ctx:
            to_weighted_explainable_object_dict({self.key_a: SourceValue(3 * u.kg)})
        self.assertIn("dimensionless", str(ctx.exception))

    def test_invalid_value_type_raises(self):
        with self.assertRaises(ValueError):
            to_weighted_explainable_object_dict({self.key_a: "3"})

    def test_non_quantity_explainable_object_value_raises(self):
        with self.assertRaises(ValueError) as ctx:
            to_weighted_explainable_object_dict({self.key_a: EmptyExplainableObject()})
        self.assertIn("ExplainableQuantity", str(ctx.exception))

    def test_invalid_input_type_raises(self):
        with self.assertRaises(ValueError):
            to_weighted_explainable_object_dict(self.key_a)

    def test_normalized_dict_keys_register_as_structural_relationship(self):
        """A normalizer-built dict passed at construction registers its keys exactly like a hand-built dict:
        the keys know their containing dict and gain a contextual dict-key container pointing at the owner."""
        key = ModelingObjectForContainerTest("weighted_key")
        owner = ModelingObjectWithInputDictForContainerTest(
            "owner_of_weighted_dict", input_dict=to_weighted_explainable_object_dict([key, key]))

        self.assertEqual([owner.input_dict], key.explainable_object_dicts_containers)
        contextual_dict_keys = [container for container in key.contextual_modeling_obj_containers
                                if isinstance(container, ContextualModelingObjectDictKey)]
        self.assertEqual(1, len(contextual_dict_keys))
        self.assertEqual(owner, contextual_dict_keys[0].modeling_obj_container)
        self.assertEqual("input_dict", contextual_dict_keys[0].attr_name_in_mod_obj_container)
        self.assertEqual(2, owner.input_dict[key].value.magnitude)


class TestWeightedExplainableObjectDict(unittest.TestCase):
    """The weight invariant (ExplainableQuantity, dimensionless, non-negative) must hold on every __setitem__,
    not only at the normalizer's constructor boundary."""

    def setUp(self):
        self.key = create_mod_obj_mock(ModelingObject, name="weighted_dict_key", id="weighted_dict_key")
        self.weighted_dict = to_weighted_explainable_object_dict({self.key: 1})

    def test_setitem_rejects_negative_weight(self):
        with self.assertRaises(ValueError) as ctx:
            self.weighted_dict[self.key] = SourceValue(-2 * u.dimensionless)
        self.assertIn("non-negative", str(ctx.exception))

    def test_setitem_rejects_non_dimensionless_weight(self):
        with self.assertRaises(ValueError) as ctx:
            self.weighted_dict[self.key] = SourceValue(3 * u.kg)
        self.assertIn("dimensionless", str(ctx.exception))

    def test_setitem_rejects_non_quantity_value(self):
        with self.assertRaises(ValueError) as ctx:
            self.weighted_dict[self.key] = EmptyExplainableObject()
        self.assertIn("ExplainableQuantity", str(ctx.exception))

    def test_valid_setitem_still_works(self):
        self.weighted_dict[self.key] = SourceValue(5 * u.dimensionless, label="updated weight")
        self.assertEqual(5, self.weighted_dict[self.key].value.magnitude)

    def test_passive_set_validates_weights_and_copy_preserves_concrete_type(self):
        """Test passive weighted sets validate values and copying preserves the concrete type."""
        with self.assertRaises(ValueError):
            self.weighted_dict._set_entry_passively(self.key, SourceValue(-1 * u.dimensionless))

        copied = self.weighted_dict.copy()

        self.assertIsInstance(copied, WeightedExplainableObjectDict)
        self.assertFalse(copied._mutations_are_transactional)
        self.assertEqual(list(self.weighted_dict.items()), list(copied.items()))


class TestWeightLabelsClassMetadata(unittest.TestCase):
    def test_every_weighted_dict_init_param_has_a_weight_label(self):
        """weight_labels is the single source of truth external consumers rely on for weight wording,
        so every WeightedExplainableObjectDict init annotation must have an entry, and vice versa."""
        from typing import get_origin

        from efootprint.all_classes_in_order import ALL_EFOOTPRINT_CLASSES_DICT
        from efootprint.utils.tools import get_init_signature_params

        for efootprint_class in ALL_EFOOTPRINT_CLASSES_DICT.values():
            weighted_dict_attrs = [
                attr_name for attr_name, param in get_init_signature_params(efootprint_class).items()
                if isinstance(get_origin(param.annotation), type)
                and issubclass(get_origin(param.annotation), WeightedExplainableObjectDict)
            ]
            self.assertEqual(
                sorted(weighted_dict_attrs), sorted(efootprint_class.weight_labels),
                f"{efootprint_class.__name__}.weight_labels must cover exactly its weighted dict init params.")

    def test_constructor_weight_labels_match_class_metadata(self):
        from efootprint.core.usage.usage_journey import UsageJourney
        from efootprint.core.usage.usage_journey_step import UsageJourneyStep

        step = UsageJourneyStep.from_defaults("step", jobs={})
        journey = UsageJourney("journey", uj_steps={step: 2})
        self.assertEqual(
            UsageJourney.weight_labels["uj_steps"], journey.uj_steps[step].label)


if __name__ == "__main__":
    unittest.main()
