from abc import abstractmethod
from math import floor, log10
from typing import Annotated, List, Literal

from efootprint.abstract_modeling_classes.empty_explainable_object import EmptyExplainableObject
from efootprint.abstract_modeling_classes.explainable_quantity import ExplainableQuantity
from efootprint.abstract_modeling_classes.modeling_object import ModelingObject
from efootprint.constants.units import u
from efootprint.utils.tools import InputUnit


InstanceCountQuantity = Annotated[ExplainableQuantity, InputUnit(u.concurrent)]


class HardwareBase(ModelingObject):
    # Mark the class as abstract but not its children when they define a default_values class attribute
    @classmethod
    @abstractmethod
    def default_values(cls):
        pass

    param_descriptions = {
        "carbon_footprint_manufacturing": (
            "Embodied carbon emitted to manufacture one unit of the hardware. Amortised over the lifespan "
            "when computing the hourly manufacturing footprint."),
        "power": (
            "Electrical power drawn by one fully-loaded unit, before applying any datacenter overhead."),
        "lifespan": (
            "Expected time before the hardware is replaced. Embodied carbon is amortised over this duration."),
        "fraction_of_usage_time": (
            "Fraction of the modeling period during which the hardware is in active use."),
    }

    # carbon_footprint_manufacturing and power are None (and not stored) for subclasses that compute
    # them from other inputs (e.g. Storage, the Boavizta and GPU server builders) — assigning a
    # computed name raises.
    def __init__(self, name: str, carbon_footprint_manufacturing: ExplainableQuantity = None,
                 power: ExplainableQuantity = None, lifespan: ExplainableQuantity = None,
                 fraction_of_usage_time: ExplainableQuantity = None):
        super().__init__(name)
        if carbon_footprint_manufacturing is not None:
            self.carbon_footprint_manufacturing = carbon_footprint_manufacturing.set_label(
                f"Carbon footprint manufacturing")
        if power is not None:
            self.power = power.set_label(f"Power")
        self.lifespan = lifespan.set_label(f"Lifespan")
        self.fraction_of_usage_time = fraction_of_usage_time.set_label("Fraction of usage time")



class InsufficientCapacityError(Exception):
    def __init__(
            self, overloaded_object: HardwareBase, capacity_type: str,
            available_capacity: ExplainableQuantity|EmptyExplainableObject,
            requested_capacity: ExplainableQuantity|EmptyExplainableObject,
            scope: Literal["busiest_hour"] | None = None):
        self.overloaded_object = overloaded_object
        self.capacity_type = capacity_type
        self.available_capacity = available_capacity
        self.requested_capacity = requested_capacity
        self.scope = scope

        message = (f"{self.overloaded_object.name} has available {capacity_type} capacity of "
                   f"{self._format(available_capacity)} but is asked for {self._format(requested_capacity)}")
        if scope == "busiest_hour":
            message += " in its busiest hour"
        super().__init__(message)

    @staticmethod
    def _format(capacity: ExplainableQuantity|EmptyExplainableObject) -> str:
        value = capacity.value
        magnitude = float(value.magnitude)
        if magnitude == 0:
            formatted = "0"
        elif 1e-3 <= abs(magnitude) < 1e9:
            # Fixed-point with 3 significant figures: .3g would turn 2500 into 2.5e+03.
            decimals = max(0, 2 - floor(log10(abs(magnitude))))
            formatted = f"{magnitude:.{decimals}f}"
            if "." in formatted:
                formatted = formatted.rstrip("0").rstrip(".")
        else:
            formatted = f"{magnitude:.2e}"
        return f"{formatted} {value.units}"
