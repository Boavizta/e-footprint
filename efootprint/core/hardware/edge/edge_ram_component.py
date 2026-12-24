from typing import List, TYPE_CHECKING

from efootprint.abstract_modeling_classes.empty_explainable_object import EmptyExplainableObject
from efootprint.abstract_modeling_classes.explainable_object_dict import ExplainableObjectDict
from efootprint.abstract_modeling_classes.explainable_quantity import ExplainableQuantity
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.constants.units import u
from efootprint.core.hardware.edge.edge_component import EdgeComponent
from efootprint.core.hardware.hardware_base import InsufficientCapacityError
from efootprint.abstract_modeling_classes.reactive_core import computed_attribute, computed_dict

if TYPE_CHECKING:
    from efootprint.core.usage.edge.edge_usage_pattern import EdgeUsagePattern


class EdgeRAMComponent(EdgeComponent):
    """A RAM bank inside an {class:EdgeDevice}. Represents one or more identical RAM units sized so that aggregated recurrent demand never exceeds available memory in its busiest hour, each hourly demand value being the average over that hour."""

    param_descriptions = {
        **EdgeComponent.param_descriptions,
        "ram_per_unit": (
            "Memory provided by one unit. Total capacity is this value times {param:EdgeRAMComponent.nb_of_units}."),
        "base_ram_consumption": (
            "RAM permanently occupied independently of recurring needs (operating system, baseline processes)."),
    }

    compatible_root_units = [u.bit_ram]
    default_values = {
        "carbon_footprint_manufacturing_per_unit": SourceValue(20 * u.kg),
        "power_per_unit": SourceValue(10 * u.W),
        "lifespan": SourceValue(6 * u.year),
        "idle_power_per_unit": SourceValue(2 * u.W),
        "nb_of_units": SourceValue(1 * u.dimensionless),
        "ram_per_unit": SourceValue(8 * u.GB_ram),
        "base_ram_consumption": SourceValue(1 * u.GB_ram),
    }

    # ram_per_unit and base_ram_consumption are None (and not stored) for subclasses that compute them
    # from the parent device (EdgeComputerRAMComponent) — assigning a computed name raises.
    def __init__(self, name: str, carbon_footprint_manufacturing_per_unit: ExplainableQuantity = None,
                 power_per_unit: ExplainableQuantity = None, lifespan: ExplainableQuantity = None,
                 idle_power_per_unit: ExplainableQuantity = None, ram_per_unit: ExplainableQuantity = None,
                 base_ram_consumption: ExplainableQuantity = None,
                 nb_of_units: ExplainableQuantity | None = None):
        super().__init__(
            name, carbon_footprint_manufacturing_per_unit, power_per_unit, lifespan, idle_power_per_unit,
            nb_of_units=nb_of_units)
        if ram_per_unit is not None:
            self.ram_per_unit = ram_per_unit.set_label(f"RAM per unit").to(u.GB_ram)
        if base_ram_consumption is not None:
            self.base_ram_consumption = base_ram_consumption.set_label(f"Base RAM consumption")



    @computed_attribute
    def ram(self):
        """Total memory provided by the RAM component, equal to per-unit RAM times the number of units."""
        return (self.ram_per_unit * self.nb_of_units).set_label(f"RAM")

    @computed_attribute(guard=True)
    def available_ram_per_instance(self):
        """Memory available for recurring needs after subtracting the base consumption. Raises error if the component is over-subscribed at design time."""
        available_ram_per_instance = self.ram.to(u.GB_ram) - self.base_ram_consumption.to(u.GB_ram)

        if available_ram_per_instance < SourceValue(0 * u.B_ram):
            raise InsufficientCapacityError(self, "RAM", self.ram.to(u.GB_ram), self.base_ram_consumption)

        return available_ram_per_instance.set_label(f"Available RAM per instance")

    @computed_dict(keys="edge_usage_patterns", guard=True)
    def unitary_hourly_ram_need_per_usage_pattern(self, usage_pattern: "EdgeUsagePattern"):
        """Hourly RAM demand on one component, broken down by usage pattern. Raises error if peak demand exceeds the component's available memory."""
        unitary_hourly_ram_need = sum(
            [need.unitary_hourly_need_per_usage_pattern[usage_pattern]
             for need in self.recurrent_needs_in_usage_pattern(usage_pattern)],
            start=EmptyExplainableObject())

        if not isinstance(unitary_hourly_ram_need, EmptyExplainableObject):
            max_ram_need = unitary_hourly_ram_need.max().to(u.GB_ram)
            if max_ram_need > self.available_ram_per_instance:
                raise InsufficientCapacityError(
                    self, "RAM", self.available_ram_per_instance, max_ram_need, scope="busiest_hour")

        return unitary_hourly_ram_need.to(u.GB_ram).set_label(
            f"Hourly RAM need for {usage_pattern.name}").generate_explainable_object_with_logical_dependency(
            self.available_ram_per_instance)

    @property
    def unitary_power_at_zero_recurrent_need(self) -> ExplainableQuantity:
        return (self.idle_power + (self.power - self.idle_power) * self.base_ram_consumption / self.ram
                ).set_label("Idle and base power")

    @computed_dict(keys="edge_usage_patterns")
    def unitary_power_per_usage_pattern(self, usage_pattern: "EdgeUsagePattern"):
        """Hourly power profile of the component for one device, derived from the RAM workload (current need plus base consumption divided by total RAM) by linearly interpolating between idle and full power."""
        if usage_pattern in self.unitary_hourly_ram_need_per_usage_pattern:
            ram_need = self.unitary_hourly_ram_need_per_usage_pattern[usage_pattern]
        else:
            ram_need = EmptyExplainableObject()

        if isinstance(ram_need, EmptyExplainableObject):
            unitary_power = self.idle_power.copy()
        else:
            ram_workload = (ram_need + self.base_ram_consumption) / self.ram
            unitary_power = self.idle_power + (self.power - self.idle_power) * ram_workload

        return unitary_power.set_label(
            f"Unitary power for {usage_pattern.name}")
