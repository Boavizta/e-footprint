import json
from copy import deepcopy
from pathlib import Path

from efootprint.abstract_modeling_classes.explainable_dict import ExplainableDict

from efootprint.abstract_modeling_classes.explainable_object_base_class import ExplainableObject, Source
from efootprint.abstract_modeling_classes.explainable_quantity import ExplainableQuantity
from efootprint.core.hardware.hardware_base import InstanceCountQuantity
from efootprint.abstract_modeling_classes.empty_explainable_object import EmptyExplainableObject
from efootprint.abstract_modeling_classes.source_objects import SourceObject, SourceValue

from efootprint.builders.hardware.boaviztapi_utils import call_boaviztapi
from efootprint.constants.units import u
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.server_base import ServerTypes
from efootprint.core.hardware.storage import Storage
from efootprint.logger import logger
from efootprint.narrate import built
from efootprint.abstract_modeling_classes.reactive_core import computed_attribute

# Provider / instance-type enums are loaded from a bundled snapshot instead of the live Boavizta
# API so that importing this module never makes a network call. Refresh the snapshot with
# scripts/refresh_boavizta_cloud_snapshot.py (documented in RELEASE_PROCESS.md); a provider or
# instance type Boavizta adds after the last refresh won't validate until then.
BOAVIZTA_CLOUD_SNAPSHOT_PATH = Path(__file__).parent / "boavizta_cloud_instances_snapshot.json"

with open(BOAVIZTA_CLOUD_SNAPSHOT_PATH) as boavizta_cloud_snapshot_file:
    boavizta_cloud_snapshot = json.load(boavizta_cloud_snapshot_file)

all_boavizta_cloud_providers = [SourceObject(provider) for provider in boavizta_cloud_snapshot["providers"]]
instance_types_conditional_list_values_dict = {
    "depends_on": "provider",
    "conditional_list_values": {
        SourceObject(provider): [SourceObject(instance_type) for instance_type in instance_types]
        for provider, instance_types in boavizta_cloud_snapshot["instances_by_provider"].items()
    }
}


class BoaviztaCloudServer(Server):
    """A {class:Server} whose hardware specifications and embodied carbon are looked up automatically from the Boavizta cloud-instance API. Provider and instance type pick a reference profile. By default, data comes from the hosted API at https://api.boavizta.org. For offline API execution, install efootprint[boaviztapi] and set the USE_BOAVIZTAPI_PACKAGE environment variable to 1. The remaining parameters mirror {class:Server}."""


    disambiguation = (
        "Use {class:BoaviztaCloudServer} for managed cloud instances available in the Boavizta catalog "
        "(AWS, Azure, GCP, Scaleway). Use {class:Server} when you have your own hardware specifications, or "
        "{class:GPUServer} for GPU-bound workloads.")

    pitfalls = (
        Server.pitfalls + " The cloud defaults set idle power to zero and electricity carbon intensity to "
        "400 g/kWh. Set {param:BoaviztaCloudServer.idle_power} and "
        "{param:BoaviztaCloudServer.average_carbon_intensity} explicitly when those assumptions do not "
        "describe the host. A usage country does not set the server electricity carbon intensity.")

    param_descriptions = {
        "provider": (
            "Cloud provider key as exposed by the Boavizta API (e.g. aws, azure, gcp, scaleway)."),
        "instance_type": (
            "Provider-specific instance type identifier. Must be valid for the chosen "
            "{param:BoaviztaCloudServer.provider}."),
        **{k: v for k, v in Server.param_descriptions.items()
           if k not in ("compute", "carbon_footprint_manufacturing", "power", "ram")},
    }

    default_values = {
            "provider": SourceObject("scaleway"),
            "instance_type": SourceObject("ent1-s"),
            "server_type": ServerTypes.autoscaling(),
            "average_carbon_intensity": SourceValue(400 * u.g / u.kWh),
            "lifespan": SourceValue(6 * u.year),
            "idle_power": SourceValue(0 * u.W),
            "power_usage_effectiveness": SourceValue(1.2 * u.dimensionless),
            "utilization_rate": SourceValue(0.9 * u.dimensionless),
            "base_ram_consumption": SourceValue(0 * u.GB_ram),
            "base_compute_consumption": SourceValue(0 * u.cpu_core),
            "fixed_nb_of_instances": EmptyExplainableObject()
        }


    server_list_values = deepcopy(Server.list_values)
    server_list_values.update({"provider": all_boavizta_cloud_providers})

    list_values = server_list_values

    server_conditional_list_values = deepcopy(Server.conditional_list_values)
    server_conditional_list_values.update({"instance_type": instance_types_conditional_list_values_dict})

    conditional_list_values = server_conditional_list_values

    def __init__(
            self, name: str, provider: ExplainableObject, instance_type: ExplainableObject, server_type: ExplainableObject,
            lifespan: ExplainableQuantity, idle_power: ExplainableQuantity,
            power_usage_effectiveness: ExplainableQuantity, average_carbon_intensity: ExplainableQuantity,
            utilization_rate: ExplainableQuantity, base_ram_consumption: ExplainableQuantity,
            base_compute_consumption: ExplainableQuantity, storage: Storage,
            fixed_nb_of_instances: InstanceCountQuantity | EmptyExplainableObject | None = None):
        super().__init__(
            name, server_type, lifespan=lifespan, idle_power=idle_power,
            power_usage_effectiveness=power_usage_effectiveness, average_carbon_intensity=average_carbon_intensity,
            utilization_rate=utilization_rate, base_ram_consumption=base_ram_consumption,
            base_compute_consumption=base_compute_consumption, storage=storage,
            fixed_nb_of_instances=fixed_nb_of_instances)
        self.provider = provider.set_label("Cloud provider")
        self.instance_type = instance_type.set_label("Instance type")
        self.impact_url = "https://api.boavizta.org/v1/cloud/instance"


    @property
    def attributes_that_shouldnt_trigger_update_logic(self):
        return super().attributes_that_shouldnt_trigger_update_logic + ["impact_url"]

    @computed_attribute
    def api_call_response(self):
        """Cached response from the Boavizta cloud-instance API for the chosen provider and instance type. Provides the impact and verbose hardware specification used by all subsequent updates."""
        params = {"provider": self.provider.value, "instance_type": self.instance_type.value}
        impact_source = Source(name="Boavizta API cloud instances",
                               link=f"{self.impact_url}?{'&'.join([key + '=' + params[key] for key in params])}")

        call_response = call_boaviztapi(url=self.impact_url, params=params)
        return ExplainableDict(
            call_response, "API call response",
            left_parent=self.provider, right_parent=self.instance_type, operator="combined in Boavizta API call with",
            source=impact_source)

    @computed_attribute
    def carbon_footprint_manufacturing(self):
        """Embodied carbon of one instance, taken from the Boavizta API response (embedded GWP impact)."""
        return ExplainableQuantity(
            float(self.api_call_response.value["impacts"]["gwp"]["embedded"]["value"]) * u.kg,
            "Manufacturing carbon footprint", left_parent=self.api_call_response,
            operator="data extraction from", source=self.api_call_response.source)

    @computed_attribute(guard=True)
    def power(self):
        """Average power drawn by one instance, taken from the Boavizta API response."""
        average_power_unit = self.api_call_response.value["verbose"]["avg_power"]["unit"]
        use_time_ratio = self.api_call_response.value["verbose"]["use_time_ratio"]["value"]
        assert average_power_unit == "W", f"Unexpected power unit {average_power_unit}"
        assert float(use_time_ratio) == 1, f"Unexpected use time ratio {use_time_ratio}"
        average_power_value = float(self.api_call_response.value["verbose"]["avg_power"]["value"])

        return ExplainableQuantity(
            average_power_value * u.W, "Power", left_parent=self.api_call_response,
            operator="data extraction from", source=self.api_call_response.source)

    @computed_attribute(guard=True)
    def ram(self):
        """Memory of one instance, taken from the Boavizta API response."""
        assert self.api_call_response.value["verbose"]["memory"]["unit"] == "GB", \
            f"Unexpected RAM unit {self.api_call_response.value['verbose']['memory']['unit']}"
        ram_spec = float(self.api_call_response.value["verbose"]["memory"]["value"])

        return ExplainableQuantity(
            ram_spec * u.GB_ram, "RAM",
            left_parent=self.api_call_response, operator="data extraction from", source=self.api_call_response.source)

    @computed_attribute
    def compute(self):
        """Number of vCPU cores on one instance, taken from the Boavizta API response."""
        nb_vcpu = float(self.api_call_response.value["verbose"]["vcpu"]["value"])

        return ExplainableQuantity(
            nb_vcpu * u.cpu_core, "Compute",
            left_parent=self.api_call_response, operator="data extraction from", source=self.api_call_response.source)

built("agent-guidance#trial-errors:quiet-import")


if __name__ == "__main__":
    for provider in all_boavizta_cloud_providers:
        for instance_type in instance_types_conditional_list_values_dict["conditional_list_values"][provider]:
            try:
                cloud_server = BoaviztaCloudServer(name=f"test_{provider}_{instance_type}",
                                    provider=SourceObject(provider.value), instance_type=SourceObject(instance_type.value),
                                    server_type=ServerTypes.autoscaling(),
                                    lifespan=SourceValue(6 * u.year),
                                    idle_power=SourceValue(0 * u.W),
                                    power_usage_effectiveness=SourceValue(1.2 * u.dimensionless),
                                    average_carbon_intensity=SourceValue(0.233 * u.kg / u.kWh),
                                    utilization_rate=SourceValue(0.9 * u.dimensionless),
                                    base_ram_consumption=SourceValue(0 * u.GB_ram),
                                    base_compute_consumption=SourceValue(0 * u.cpu_core),
                                    storage=Storage.ssd())
                for attr_name in ["api_call_response", "carbon_footprint_manufacturing", "power", "ram", "compute"]:
                    getattr(cloud_server, attr_name)
                logger.info(f"{provider} - {instance_type}: Compute {cloud_server.compute} RAM {cloud_server.ram} "
                            f"CCF {cloud_server.carbon_footprint_manufacturing} power {cloud_server.power}.")
            except Exception as e:
                logger.error(f"Error with provider {provider} and instance type {instance_type}: {e}")
