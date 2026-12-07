import unittest
from typing import Annotated, get_args, get_type_hints
from unittest.mock import MagicMock, PropertyMock, patch

import pytest

from comprehension_harness.python.declare import titled
from efootprint.abstract_modeling_classes.contextual_modeling_object_attribute import ContextualModelingObjectAttribute
from efootprint.abstract_modeling_classes.empty_explainable_object import EmptyExplainableObject
from efootprint.abstract_modeling_classes.explainable_hourly_quantities import ExplainableHourlyQuantities
from efootprint.abstract_modeling_classes.explainable_quantity import ExplainableQuantity
from efootprint.abstract_modeling_classes.explainable_object_dict import ExplainableObjectDict
from efootprint.abstract_modeling_classes.list_linked_to_modeling_obj import ListLinkedToModelingObj
from efootprint.abstract_modeling_classes.modeling_object import ModelingObject
from efootprint.abstract_modeling_classes.modeling_update import ModelingUpdate
from efootprint.abstract_modeling_classes.object_linked_to_modeling_obj import ObjectLinkedToModelingObj
from efootprint.abstract_modeling_classes.reactive_core import ReactiveSlot
from efootprint.abstract_modeling_classes.source_objects import SourceObject, SourceValue
from efootprint.api_utils.json_to_system import load_system_document
from efootprint.api_utils.system_to_json import system_to_json
from efootprint.builders.hardware.edge.edge_computer import EdgeComputer
from efootprint.builders.usage.edge.recurrent_edge_process import RecurrentEdgeProcess
from efootprint.core.usage.edge.edge_function import EdgeFunction
from efootprint.builders.timeseries import ExplainableHourlyQuantitiesFromFormInputs
from efootprint.builders.hardware.boavizta_cloud_server import BoaviztaCloudServer
from efootprint.builders.hardware.boavizta_server_from_config import BoaviztaServerFromConfig
from efootprint.constants.countries import Countries
from efootprint.constants.units import u
from efootprint.comparison.duplication import duplicate_system
from efootprint.core.hardware.edge.edge_storage import EdgeStorage
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.server_base import ServerBase, ServerTypes
from efootprint.core.hardware.gpu_server import GPUServer
from efootprint.core.hardware.storage import Storage
from efootprint.core.hardware.network import Network
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_pattern import UsagePattern
from efootprint.modeling_examples import load_introductory_example_system
from efootprint.utils.tools import InputUnit, get_expected_input_unit, get_init_signature_params


class OptionalDuration(ModelingObject):
    def __init__(self, name: str, duration: Annotated[ExplainableQuantity, InputUnit(u.hour)] | EmptyExplainableObject):
        super().__init__(name)
        self.duration = duration


class DefaultUnitOptionalDuration(OptionalDuration):
    default_values = {"duration": SourceValue(1 * u.watt)}


class UndeclaredOptionalQuantity(ModelingObject):
    default_values = {"quantity": SourceValue(1 * u.watt)}

    def __init__(self, name: str, quantity: ExplainableQuantity | EmptyExplainableObject):
        super().__init__(name)
        self.quantity = quantity


class SignedOptionalDuration(OptionalDuration):
    @classmethod
    def attributes_that_can_have_negative_values(cls):
        return ["duration"]


@titled("agent-guidance-modeling-recipes#reject-reused-assumption: Reusing a SourceValue in construction names both inputs and suggests making a copy [reuse-hint]")
def test_reused_source_value_points_to_copy():
    original = OptionalDuration("Original model", SourceValue(2 * u.hour))

    with pytest.raises(PermissionError) as error:
        OptionalDuration("New model", original.duration)

    assert all(fragment in str(error.value) for fragment in (
        "Original model.duration", "New model.duration", ".copy()"))
    assert original.duration.modeling_obj_container is original
    copied = OptionalDuration("New model", original.duration.copy())
    assert copied.duration is not original.duration
    assert copied.duration.value == original.duration.value


class DurationAndWeights(ModelingObject):
    def __init__(self, name, duration: ExplainableQuantity, weights: ExplainableObjectDict):
        super().__init__(name)
        self.duration = duration
        self.weights = weights


@titled("agent-guidance-modeling-recipes#reject-reused-assumption: A batch rejected for reusing a SourceValue preserves the inputs and accepts a retry with a copy [reject-reuse-safely]")
def test_rejected_source_value_reuse_preserves_inputs():
    source = OptionalDuration("Source", SourceValue(2 * u.hour))
    destination = OptionalDuration("Destination", SourceValue(3 * u.hour))
    sibling = OptionalDuration("Sibling", SourceValue(4 * u.hour))
    originals = (source.duration, destination.duration, sibling.duration)
    replacement = SourceValue(5 * u.hour)

    with pytest.raises(PermissionError):
        destination.duration = source.duration
    with pytest.raises(PermissionError):
        ModelingUpdate([[sibling.duration, replacement], [destination.duration, source.duration]])

    for model, original in zip((source, destination, sibling), originals):
        assert model.duration is original
        assert original.modeling_obj_container is model
        assert original.attr_name_in_mod_obj_container == "duration"
    assert replacement.modeling_obj_container is None

    copied = source.duration.copy()
    ModelingUpdate([[sibling.duration, replacement], [destination.duration, copied]])
    assert sibling.duration is replacement
    assert destination.duration is copied
    assert source.duration is originals[0]


@titled("agent-guidance-modeling-recipes#reject-reused-assumption: A copied numeric assumption is rejected safely in construction and live updates with a copy hint")
def test_rejected_copied_numeric_input_preserves_inputs():
    original = OptionalDuration("Original", SourceValue(2 * u.hour))
    source = OptionalDuration("Source", original.duration.copy())
    destination = OptionalDuration("Destination", SourceValue(3 * u.hour))
    sibling = OptionalDuration("Sibling", SourceValue(4 * u.hour))
    originals = source.duration, destination.duration, sibling.duration
    replacement = SourceValue(5 * u.hour)

    with pytest.raises(PermissionError, match=r"\.copy\(\)") as error:
        OptionalDuration("New model", source.duration)
    assert "Source.duration" in str(error.value)
    assert "New model.duration" in str(error.value)
    with pytest.raises(PermissionError, match=r"\.copy\(\)"):
        destination.duration = source.duration
    with pytest.raises(PermissionError, match=r"\.copy\(\)"):
        ModelingUpdate([[sibling.duration, replacement], [destination.duration, source.duration]])

    for model, value in zip((source, destination, sibling), originals):
        assert model.duration is value
        assert value.modeling_obj_container is model
    assert replacement.modeling_obj_container is None
    copied = source.duration.copy()
    ModelingUpdate([[sibling.duration, replacement], [destination.duration, copied]])
    assert sibling.duration is replacement
    assert destination.duration is copied
    assert copied.modeling_obj_container is destination
    assert source.duration is originals[0]


@titled("agent-guidance-modeling-recipes#reject-reused-assumption: Comparison counterparts with equal IDs reject numeric input sharing and remain independently editable")
def test_equal_id_model_instances_reject_numeric_input_sharing():
    reference = load_introductory_example_system("ecommerce")
    variant = duplicate_system(reference)
    source = reference.storages[0]
    destination = next(storage for storage in variant.storages if storage.id == source.id)
    source.lifespan = SourceValue(7 * u.year)
    original_source = source.lifespan
    original_destination = destination.lifespan
    source_owner = original_source.modeling_obj_container
    destination_owner = original_destination.modeling_obj_container
    assert source_owner is not destination_owner
    assert source_owner.id == destination_owner.id

    with pytest.raises(PermissionError, match=r"\.copy\(\)"):
        destination.lifespan = source.lifespan

    assert source.lifespan is original_source
    assert destination.lifespan is original_destination
    assert original_source.modeling_obj_container is source_owner
    assert original_destination.modeling_obj_container is destination_owner
    destination.lifespan = source.lifespan.copy()
    source.lifespan = SourceValue(8 * u.year)
    assert source.lifespan.value == 8 * u.year
    assert destination.lifespan.value == 7 * u.year
    assert source.lifespan.modeling_obj_container is source_owner
    assert destination.lifespan.modeling_obj_container is destination_owner


@titled("agent-guidance-modeling-recipes#reject-reused-assumption: Equal-ID owners reject missing input reuse and accept a retry with a copy")
def test_equal_id_model_instances_reject_missing_input_reuse():
    source = OptionalDuration("Same model", EmptyExplainableObject())
    destination = OptionalDuration("Same model", SourceValue(2 * u.hour))
    missing, previous = source.duration, destination.duration
    assert source.id == destination.id

    with pytest.raises(PermissionError, match=r"\.copy\(\)"):
        destination.duration = missing

    assert source.duration is missing
    assert missing.modeling_obj_container is source
    assert destination.duration is previous
    assert previous.modeling_obj_container is destination

    copied = missing.copy()
    destination.duration = copied
    assert destination.duration is copied
    assert copied.modeling_obj_container is destination
    assert missing.modeling_obj_container is source


@titled("agent-guidance-modeling-recipes#reject-reused-assumption: Equal-ID owners reject reuse of an attached empty input dictionary")
def test_equal_id_model_instances_reject_empty_input_dictionary_reuse():
    source = DurationAndWeights("Same model", SourceValue(1 * u.hour), ExplainableObjectDict())
    destination = DurationAndWeights("Same model", SourceValue(2 * u.hour), ExplainableObjectDict({
        "original": SourceValue(1 * u.dimensionless)}))
    incoming, previous = source.weights, destination.weights
    previous_weight = previous["original"]
    assert source.id == destination.id

    with pytest.raises(PermissionError, match="Build a new dictionary"):
        destination.weights = incoming

    assert source.weights is incoming
    assert incoming.modeling_obj_container is source
    assert destination.weights is previous
    assert previous.modeling_obj_container is destination
    assert previous["original"] is previous_weight
    assert previous_weight.modeling_obj_container is destination


@titled("agent-guidance-modeling-recipes#reject-reused-assumption: A fresh input dictionary cannot carry a missing value owned by another model")
def test_input_dictionary_rejects_reuse_of_owned_missing_value():
    source = DurationAndWeights("Same model", SourceValue(1 * u.hour), ExplainableObjectDict({
        "missing": EmptyExplainableObject()}))
    destination = DurationAndWeights("Same model", SourceValue(2 * u.hour), ExplainableObjectDict())
    source_weights, previous = source.weights, destination.weights
    incoming = source_weights.copy()
    missing = incoming["missing"]
    assert source.id == destination.id

    with pytest.raises(PermissionError, match=r"\.copy\(\)"):
        destination.weights = incoming

    assert incoming.modeling_obj_container is None
    assert source.weights is source_weights
    assert source_weights["missing"] is missing
    assert missing.modeling_obj_container is source
    assert destination.weights is previous
    assert previous.modeling_obj_container is destination


@titled("agent-guidance-modeling-recipes#reject-reused-assumption: An ordered batch can attach a SourceValue after the previous owner releases it")
def test_source_value_can_move_in_ordered_batch():
    source = DurationAndWeights("Source", SourceValue(2 * u.hour), ExplainableObjectDict({
        "original": SourceValue(1 * u.dimensionless)}))
    destination = DurationAndWeights("Destination", SourceValue(3 * u.hour), ExplainableObjectDict({
        "original": SourceValue(2 * u.dimensionless)}))
    duration, weight = source.duration, source.weights["original"]

    ModelingUpdate([
        [source.duration, SourceValue(4 * u.hour)],
        [destination.duration, duration],
        [source.weights, {"replacement": SourceValue(3 * u.dimensionless)}],
        [destination.weights, {"moved": weight}],
    ])

    assert destination.duration is duration
    assert duration.modeling_obj_container is destination
    assert destination.weights["moved"] is weight
    assert weight.modeling_obj_container is destination
    assert weight.attr_name_in_mod_obj_container == "weights"
    assert list(source.weights) == ["replacement"]


@titled("agent-guidance-modeling-recipes#reject-reused-assumption: A batch rejects one fresh SourceValue shared by two owners and accepts distinct values with equal quantities")
def test_batch_distinguishes_shared_and_equal_source_values():
    first = OptionalDuration("First", SourceValue(1 * u.hour))
    second = OptionalDuration("Second", SourceValue(2 * u.hour))
    originals = first.duration, second.duration
    shared = SourceValue(3 * u.hour)

    with pytest.raises(PermissionError):
        ModelingUpdate([[first.duration, shared], [second.duration, shared]])

    assert first.duration is originals[0]
    assert second.duration is originals[1]
    assert shared.modeling_obj_container is None
    equal = SourceValue(3 * u.hour)
    ModelingUpdate([[first.duration, shared], [second.duration, equal]])
    assert first.duration is shared
    assert second.duration is equal
    assert shared.modeling_obj_container is first
    assert equal.modeling_obj_container is second


class TestModelingUpdate(unittest.TestCase):
    def test_accepted_list_update_unregisters_old_wrappers_and_round_trips(self):
        device = EdgeComputer.from_defaults("List update device", storage=EdgeStorage.from_defaults("List update storage"))
        first = RecurrentEdgeProcess.from_defaults("Removed need", edge_device=device)
        second = RecurrentEdgeProcess.from_defaults("Kept need", edge_device=device)
        function = EdgeFunction("Updated function", [first, second], [])
        old_wrappers = list(function.recurrent_edge_device_needs)

        ModelingUpdate([[function.recurrent_edge_device_needs, [second]]])

        self.assertEqual(first.contextual_modeling_obj_containers, [])
        self.assertTrue(all(wrapper.modeling_obj_container is None for wrapper in old_wrappers))
        self.assertEqual(len(second.contextual_modeling_obj_containers), 1)
        self.assertIs(second.contextual_modeling_obj_containers[0], function.recurrent_edge_device_needs[0])
        _, restored, _ = load_system_document(system_to_json(function, save_computed_state=False))
        restored_second = restored[second.id]
        self.assertEqual(restored_second.modeling_obj_containers, [restored[function.id]])
        self.assertIs(restored_second.contextual_modeling_obj_containers[0],
                      restored[function.id].recurrent_edge_device_needs[0])

    def test_rejected_list_update_restores_same_wrappers_and_round_trips(self):
        device = EdgeComputer.from_defaults("Rollback device", storage=EdgeStorage.from_defaults("Rollback device storage"))
        first = RecurrentEdgeProcess.from_defaults("First rollback need", edge_device=device)
        second = RecurrentEdgeProcess.from_defaults("Second rollback need", edge_device=device)
        function = EdgeFunction("Rollback function", [first, second], [])
        server = Server.from_defaults("Rollback sibling", storage=Storage.from_defaults("Rollback sibling storage"))
        original_list = function.recurrent_edge_device_needs
        original_wrappers = list(original_list)
        original_type = server.server_type

        with self.assertRaisesRegex(ValueError, "not in the list"):
            ModelingUpdate([[original_list, [second]], [original_type, SourceObject("unknown")]])

        self.assertIs(function.recurrent_edge_device_needs, original_list)
        self.assertIs(server.server_type, original_type)
        for need, wrapper in zip((first, second), original_wrappers):
            self.assertEqual(len(need.contextual_modeling_obj_containers), 1)
            self.assertIs(need.contextual_modeling_obj_containers[0], wrapper)
            self.assertIs(wrapper.modeling_obj_container, function)
        _, restored, _ = load_system_document(system_to_json(function, save_computed_state=False))
        for need in (first, second):
            self.assertEqual(restored[need.id].modeling_obj_containers, [restored[function.id]])

    def test_optional_quantity_updates_validate_units_and_sign(self):
        """Compatible units and empty edits work; invalid edits retain the attached value."""
        model = OptionalDuration("Optional duration", EmptyExplainableObject())
        for replacement in (SourceValue(2 * u.day), SourceValue(0 * u.minute), EmptyExplainableObject()):
            ModelingUpdate([[model.duration, replacement]])
            self.assertIs(model.duration, replacement)
        for replacement, error in ((SourceValue(1 * u.watt), "not homogeneous"),
                                   (SourceValue(-1 * u.hour), "negative")):
            original = model.duration
            with self.subTest(value=replacement), self.assertRaisesRegex(ValueError, error):
                ModelingUpdate([[original, replacement]])
            self.assertIs(model.duration, original)

        signed = SignedOptionalDuration("Signed duration", EmptyExplainableObject())
        negative = SourceValue(-1 * u.hour)
        ModelingUpdate([[signed.duration, negative]])
        self.assertIs(signed.duration, negative)

    @titled("Assigning a bare number to a live optional quantity names the input and unit-bearing replacement, preserving its value")
    def test_plain_number_on_live_optional_quantity(self):
        """Test a plain number is refused before replacing a live optional quantity."""
        model = OptionalDuration("Plain-number duration", SourceValue(2 * u.hour))
        original = model.duration

        with self.assertRaisesRegex(TypeError, r"OptionalDuration.duration.*SourceValue\(number \* unit\)"):
            model.duration = 3

        self.assertIs(model.duration, original)

    def test_optional_quantity_default_unit_takes_priority_over_metadata(self):
        model = DefaultUnitOptionalDuration("Default unit", EmptyExplainableObject())
        self.assertEqual(get_expected_input_unit(type(model), "duration"), u.watt)
        value = SourceValue(1 * u.kilowatt)
        ModelingUpdate([[model.duration, value]])
        self.assertIs(model.duration, value)
        with self.assertRaisesRegex(ValueError, "not homogeneous"):
            ModelingUpdate([[value, SourceValue(1 * u.hour)]])
        self.assertIs(model.duration, value)

    def test_missing_optional_unit_rejects_quantity_and_empty_updates(self):
        model = UndeclaredOptionalQuantity("Undeclared unit", SourceValue(1 * u.watt))
        for defaults in ({}, {"quantity": EmptyExplainableObject()}):
            with patch.object(UndeclaredOptionalQuantity, "default_values", defaults):
                for replacement in (SourceValue(2 * u.watt), EmptyExplainableObject()):
                    original = model.quantity
                    with self.subTest(defaults=defaults, value=replacement):
                        with self.assertRaisesRegex(TypeError, "UndeclaredOptionalQuantity.quantity"):
                            ModelingUpdate([[original, replacement]])
                    self.assertIs(model.quantity, original)

    def test_all_count_constructors_expose_metadata_and_plain_runtime_types(self):
        for cls in (ServerBase, Server, GPUServer, Storage, BoaviztaCloudServer, BoaviztaServerFromConfig):
            with self.subTest(cls=cls.__name__):
                self.assertEqual(get_expected_input_unit(cls, "fixed_nb_of_instances"), u.concurrent)
                runtime_members = get_args(get_init_signature_params(cls)["fixed_nb_of_instances"].annotation)
                self.assertIn(ExplainableQuantity, runtime_members)
                self.assertIn(EmptyExplainableObject, runtime_members)
                declared = get_type_hints(cls.__init__, include_extras=True)["fixed_nb_of_instances"]
                self.assertIn(Annotated[ExplainableQuantity, InputUnit(u.concurrent)], get_args(declared))
                if cls in (BoaviztaCloudServer, BoaviztaServerFromConfig):
                    self.assertIn(type(None), runtime_members)

    def test_count_updates_reject_incompatible_units_and_negative_values(self):
        for model in (Storage.from_defaults("Count storage"),
                      Server.from_defaults("Count server", storage=Storage.from_defaults("Server storage"),
                                           server_type=ServerTypes.on_premise())):
            for replacement, error in ((SourceValue(1 * u.watt), "not homogeneous"),
                                       (SourceValue(-1 * u.concurrent), "negative")):
                original = model.fixed_nb_of_instances
                with self.subTest(cls=type(model).__name__, value=replacement):
                    with self.assertRaisesRegex(ValueError, error):
                        ModelingUpdate([[original, replacement]])
                self.assertIs(model.fixed_nb_of_instances, original)

    def test_conditional_empty_choice_rejects_zero_and_accepts_reconciled_batch(self):
        """Test zero is invalid for an empty-only count, through dependent and controller edits."""
        server = Server.from_defaults("Conditional count", storage=Storage.from_defaults("Conditional storage"))
        original_count = server.fixed_nb_of_instances
        with self.assertRaisesRegex(ValueError, "not in the list"):
            ModelingUpdate([[original_count, SourceValue(0 * u.concurrent)]])
        self.assertIs(server.fixed_nb_of_instances, original_count)

        ModelingUpdate([[server.server_type, ServerTypes.on_premise()],
                        [server.fixed_nb_of_instances, SourceValue(0 * u.concurrent)]])
        original_type, original_count = server.server_type, server.fixed_nb_of_instances
        with self.assertRaisesRegex(ValueError, "not in the list"):
            ModelingUpdate([[original_type, ServerTypes.autoscaling()]])
        self.assertIs(server.server_type, original_type)
        self.assertIs(server.fixed_nb_of_instances, original_count)

        empty = EmptyExplainableObject()
        update = ModelingUpdate([[server.server_type, ServerTypes.autoscaling()], [original_count, empty]])
        self.assertEqual(len(update.changes_list), 2)
        self.assertIs(server.fixed_nb_of_instances, empty)

    def test_equal_timeseries_keep_authored_changes_and_builder_transitions(self):
        """Test equal hourly arrays retain changed form inputs and raw/builder transitions."""
        form_inputs = {
            "start_date": "2025-01-01", "modeling_duration_value": 1, "modeling_duration_unit": "month",
            "initial_volume": 1000, "initial_volume_timespan": "month",
            "net_growth_rate_in_percentage": 0, "net_growth_rate_timespan": "year",
        }
        series = ExplainableHourlyQuantitiesFromFormInputs(form_inputs)
        pattern = UsagePattern(
            "Authored timeseries", {UsageJourney("Empty journey", {}): 1}, [],
            Network.from_defaults("Timeseries network"), Countries.FRANCE(), series)
        changed_inputs = {**form_inputs, "net_growth_rate_timespan": "month"}
        changed = ExplainableHourlyQuantitiesFromFormInputs(changed_inputs)
        raw = ExplainableHourlyQuantities(series.value.copy(), series.start_date, label="Raw timeseries")
        for replacement in (changed, raw, ExplainableHourlyQuantitiesFromFormInputs(changed_inputs)):
            with self.subTest(builder=type(replacement).__name__):
                self.assertEqual(pattern.hourly_occurrences, replacement)
                update = ModelingUpdate([[pattern.hourly_occurrences, replacement]])
                self.assertEqual(len(update.changes_list), 1)
                self.assertIs(pattern.hourly_occurrences, replacement)
                _, restored, _ = load_system_document(system_to_json(pattern, save_computed_state=False))
                self.assertEqual(restored[pattern.id].hourly_occurrences.to_json(), replacement.to_json())

        current = pattern.hourly_occurrences
        update = ModelingUpdate([[current, ExplainableHourlyQuantitiesFromFormInputs(changed_inputs)]])
        self.assertEqual(update.changes_list, [])
        self.assertIs(pattern.hourly_occurrences, current)

    def test_optional_zero_and_empty_are_distinct_changes_and_round_trip(self):
        """Test explicit zero and omitted Server counts survive edits and serialization in both directions."""
        server = Server.from_defaults("Optional count", storage=Storage.from_defaults("Storage"),
                                      server_type=ServerTypes.on_premise())
        for new_value in (SourceValue(0 * u.concurrent), EmptyExplainableObject()):
            self.assertEqual(server.fixed_nb_of_instances, new_value)
            update = ModelingUpdate([[server.fixed_nb_of_instances, new_value]])
            self.assertEqual(len(update.changes_list), 1)
            self.assertIs(server.fixed_nb_of_instances, new_value)
            _, restored, _ = load_system_document(system_to_json(server, save_computed_state=False))
            self.assertEqual(isinstance(restored[server.id].fixed_nb_of_instances, EmptyExplainableObject),
                             isinstance(new_value, EmptyExplainableObject))

        empty = server.fixed_nb_of_instances
        update = ModelingUpdate([[empty, EmptyExplainableObject()]])
        self.assertEqual(update.changes_list, [])
        self.assertIs(server.fixed_nb_of_instances, empty)

    def test_optional_presence_change_rolls_back_with_rejected_sibling(self):
        """Test a rejected batch restores the original optional-count object and sibling."""
        server = Server.from_defaults(
            "Rollback count", storage=Storage.from_defaults("Rollback storage"),
            server_type=ServerTypes.on_premise(), fixed_nb_of_instances=SourceValue(0 * u.concurrent))
        original = server.fixed_nb_of_instances
        server_type = server.server_type
        with self.assertRaisesRegex(ValueError, "not in the list"):
            ModelingUpdate([[original, EmptyExplainableObject()], [server_type, SourceObject("unknown")]])
        self.assertIs(server.fixed_nb_of_instances, original)
        self.assertIs(server.server_type, server_type)

    def test_default_pulls_guards_but_leaves_ordinary_invalidated_slots_void(self):
        """Test the default update validates guards without eagerly pulling ordinary computations."""
        pulls = []
        ordinary_slot = ReactiveSlot("ordinary", lambda: pulls.append("ordinary"))
        guard_slot = ReactiveSlot("guard", lambda: pulls.append("guard"))
        guard_slot.guard = True
        modeling_update = ModelingUpdate.__new__(ModelingUpdate)
        modeling_update.system = MagicMock()
        modeling_update.eager_outputs = None
        modeling_update.newly_linked_mod_objs = []

        affected_count = modeling_update.pull_eagerly({ordinary_slot, guard_slot})

        self.assertEqual(2, affected_count)
        self.assertEqual(["guard"], pulls)
        self.assertTrue(guard_slot.has_cached_value)
        self.assertFalse(ordinary_slot.has_cached_value)

    def test_explicit_eager_outputs_are_pulled(self):
        """Test callers can opt into pulling selected outputs after validation."""
        output_owner = MagicMock()
        selected_output = PropertyMock(return_value="computed")
        type(output_owner).selected_output = selected_output
        modeling_update = ModelingUpdate.__new__(ModelingUpdate)
        modeling_update.system = MagicMock()
        modeling_update.eager_outputs = [(output_owner, "selected_output")]
        modeling_update.newly_linked_mod_objs = []

        modeling_update.pull_eagerly(set())

        selected_output.assert_called_once_with()

    def test_parse_changes_list_wrong_input_types_raises_value_error(self):
        modeling_update = ModelingUpdate.__new__(ModelingUpdate)  # Bypass __init__
        old_value = MagicMock(spec=ObjectLinkedToModelingObj)
        old_value.modeling_obj_container = MagicMock()
        old_value.attr_name_in_mod_obj_container = MagicMock()
        new_value = 1

        modeling_update.changes_list = [(old_value, new_value)]

        with self.assertRaises(ValueError):
            modeling_update.parse_changes_list()

    def test_apply_changes_with_mixed_objects(self):
        modeling_update = ModelingUpdate.__new__(ModelingUpdate)  # Bypass __init__

        old_value_1 = MagicMock(spec=ContextualModelingObjectAttribute)
        new_value_1 = MagicMock(spec=ContextualModelingObjectAttribute)
        old_value_1.modeling_obj_container = MagicMock()
        old_value_1.attr_name_in_mod_obj_container = "attr_1"

        old_value_2 = MagicMock(spec=ListLinkedToModelingObj)
        new_value_2 = MagicMock(spec=ListLinkedToModelingObj)
        old_value_2.modeling_obj_container = MagicMock()
        old_value_2.attr_name_in_mod_obj_container = "attr_2"

        modeling_update.changes_list = [[old_value_1, new_value_1], [old_value_2, new_value_2]]

        modeling_update.apply_changes()

        old_value_1.replace_in_mod_obj_container_without_recomputation.assert_called_once_with(new_value_1)
        old_value_2.replace_in_mod_obj_container_without_recomputation.assert_called_once_with(new_value_2)


if __name__ == '__main__':
    unittest.main()
