from datetime import timedelta
from typing import Dict, List, Optional

from efootprint.abstract_modeling_classes.explainable_object_dict import ExplainableObjectDict
from efootprint.abstract_modeling_classes.modeling_object import ModelingObject
from efootprint.builders.external_apis.external_api_base_class import ExternalAPI, ExternalAPIServer
from efootprint.builders.external_apis.external_api_job_base_class import ExternalAPIJob
from efootprint.builders.services.service_base_class import Service
from efootprint.constants.units import u
from efootprint.builders.hardware.edge.edge_computer import EdgeComputer
from efootprint.core.country import Country
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.edge.edge_device import EdgeDevice
from efootprint.core.hardware.edge.edge_storage import EdgeStorage
from efootprint.core.hardware.network import Network
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.server_base import ServerBase
from efootprint.core.hardware.storage import Storage
from efootprint.core.usage.edge.edge_usage_journey import EdgeUsageJourney
from efootprint.core.usage.edge.edge_usage_pattern import EdgeUsagePattern
from efootprint.core.usage.job import JobBase
from efootprint.core.usage.usage_pattern import UsagePattern
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.abstract_modeling_classes.explainable_hourly_quantities import ExplainableHourlyQuantities
from efootprint.abstract_modeling_classes.explainable_quantity import ExplainableQuantity
from efootprint.abstract_modeling_classes.empty_explainable_object import EmptyExplainableObject
from efootprint.utils.display import human_readable_unit, display_quantity_as_str
from efootprint.utils.optional_dependencies import requires_extra
from efootprint.abstract_modeling_classes.reactive_core import (
    computed_attribute, computed_structure)
from efootprint.core.attribution import attribution_sources, evict_attribution_source_intermediates
from efootprint.narrate import narrate


class System(ModelingObject):
    """Top-level container of an e-footprint model. Aggregates one or more {class:UsagePattern}s and {class:EdgeUsagePattern}s and exposes the total manufacturing and use footprint of the modeled digital service."""

    interactions = (
        "Construct {class:System} last, once all {class:UsagePattern} and {class:EdgeUsagePattern} objects "
        "have been wired up. The system kicks off the calculation pipeline and is the entry point for "
        "footprint plots and serialization helpers.")

    param_descriptions = {
        "usage_patterns": (
            "List of {class:UsagePattern}s describing web-style traffic against the system's servers."),
        "edge_usage_patterns": (
            "List of {class:EdgeUsagePattern}s describing edge-side workloads. Pass an empty list for "
            "purely web systems."),
    }

    def __init__(self, name: str, usage_patterns: List[UsagePattern], edge_usage_patterns: List[EdgeUsagePattern],):
        super().__init__(name)
        self.usage_patterns = usage_patterns
        self.edge_usage_patterns = edge_usage_patterns
        self.check_no_object_to_link_is_already_linked_to_another_system()

    def check_no_object_to_link_is_already_linked_to_another_system(self):
        narrate("The system checks ownership throughout its linked model: **every modeling object belongs to at most one system**, including objects reached through shared components.")
        for mod_obj in self.all_linked_objects:
            mod_obj_systems = mod_obj.systems
            if mod_obj_systems and mod_obj_systems[0].id != self.id:
                narrate("An object already owned by another system is refused: **a second system cannot reuse the first system's live objects**.", lambda: {"object": mod_obj.name, "existing_system": mod_obj_systems[0].name, "new_system": self.name})
                raise PermissionError(f"{mod_obj.name} is already linked to {mod_obj_systems[0].name}, so it is "
                                      f"impossible to link it to {self.name}. "
                                      "Use duplicate_system to create an independent copy of the existing system, "
                                      "or an ObjectLibrary (efootprint.api_utils.object_library) to reuse a server "
                                      "or an edge device across models.")
            if len(mod_obj_systems) > 1:
                raise ValueError(f"{mod_obj.name} is linked to 2 systems, this should never happen, please report an"
                                 f" e-footprint bug at https://github.com/Boavizta/e-footprint/issues")

    @property
    def systems(self) -> List:
        return [self]

    def after_init(self):
        narrate("The system pulls guards across the linked model before construction completes: **invalid capacity fails here**, while ordinary outputs are computed only when read.")
        for mod_obj in dict.fromkeys([self] + self.all_linked_objects):
            mod_obj.pull_guard_attributes()

    def get_objects_linked_to_usage_patterns(
            self, usage_patterns: List[UsagePattern]) -> List[ModelingObject]:
        output_list =  self.storages + usage_patterns
        usage_journeys = self.usage_journeys
        uj_steps = list(dict.fromkeys(sum([list(uj.uj_steps) for uj in usage_journeys], start=[])))
        devices = list(dict.fromkeys(sum([up.devices for up in usage_patterns], start=[])))
        all_modeling_objects = output_list + usage_journeys + uj_steps + devices

        return all_modeling_objects

    def get_objects_linked_to_edge_usage_patterns(
            self, edge_usage_patterns: List[EdgeUsagePattern]) -> List[ModelingObject]:
        output_list = self.edge_storages + edge_usage_patterns
        edge_usage_journeys = self.edge_usage_journeys
        edge_functions = list(dict.fromkeys(sum([euj.edge_functions for euj in edge_usage_journeys], start=[])))
        recurrent_edge_device_needs = list(
            set(sum([ef.recurrent_edge_device_needs for ef in edge_functions], start=[])))
        recurrent_server_needs = list(
            set(sum([ef.recurrent_server_needs for ef in edge_functions], start=[])))
        recurrent_edge_component_needs = list(
            set(sum([redn.recurrent_edge_component_needs for redn in recurrent_edge_device_needs], start=[])))
        edge_devices = self.edge_devices
        edge_devices_components = list(dict.fromkeys(sum([ed.components for ed in edge_devices], start=[])))
        edge_device_groups = []
        for ed in edge_devices:
            for group in ed.parent_groups:
                if group not in edge_device_groups:
                    edge_device_groups.append(group)
                    for ancestor in group._find_all_ancestor_groups():
                        if ancestor not in edge_device_groups:
                            edge_device_groups.append(ancestor)
        all_modeling_objects = (
                output_list + edge_usage_journeys + edge_functions + recurrent_edge_device_needs
                + recurrent_server_needs + recurrent_edge_component_needs
                + edge_devices + edge_devices_components + edge_device_groups)

        return all_modeling_objects

    @property
    def all_linked_objects(self):
        return (self.networks + self.jobs + self.servers + self.services + self.external_apis
                + self.external_api_servers + self.countries
                + self.get_objects_linked_to_usage_patterns(self.usage_patterns)
                + self.get_objects_linked_to_edge_usage_patterns(self.edge_usage_patterns))

    @property
    def usage_journeys(self) -> List[UsageJourney]:
        return list(dict.fromkeys(journey for up in self.usage_patterns for journey in up.usage_journeys))

    @property
    def edge_usage_journeys(self) -> List[EdgeUsageJourney]:
        return list(dict.fromkeys(
            journey for eup in self.edge_usage_patterns for journey in eup.edge_usage_journeys))

    @property
    def devices(self) -> List[Device]:
        return list(dict.fromkeys(sum([up.devices for up in self.usage_patterns], start=[])))

    @property
    def countries(self) -> List[Country]:
        countries = list(dict.fromkeys([up.country for up in self.usage_patterns]
                             + [eup.country for eup in self.edge_usage_patterns]))
        return countries

    @property
    def networks(self) -> List[Network]:
        return list(dict.fromkeys([up.network for up in self.usage_patterns] + [eup.network for eup in self.edge_usage_patterns]))

    @property
    def jobs(self) -> List[JobBase]:
        jobs_from_usage_patterns = sum([up.jobs for up in self.usage_patterns], start=[])
        jobs_from_edge_usage_patterns = sum([eup.jobs for eup in self.edge_usage_patterns], start=[])
        return list(dict.fromkeys(jobs_from_usage_patterns + jobs_from_edge_usage_patterns))

    @property
    def servers(self) -> List[Server]:
        # Every JobBase subclass exposes `server` (Job/GPUJob direct, ServiceJob and ExternalAPIJob via property).
        return list(dict.fromkeys([job.server for job in self.jobs if isinstance(job.server, ServerBase)]))

    @property
    def services(self) -> List[Service]:
        return list(dict.fromkeys(sum([server.installed_services for server in self.servers], start=[])))

    @property
    def external_apis(self) -> List[ExternalAPI]:
        return list(dict.fromkeys([job.external_api for job in self.jobs if isinstance(job, ExternalAPIJob)]))

    @property
    def external_api_servers(self) -> List[ExternalAPIServer]:
        return list(dict.fromkeys([external_api.server for external_api in self.external_apis]))

    @property
    def edge_devices(self) -> List[EdgeDevice]:
        return list(dict.fromkeys(sum([euj.edge_devices for euj in self.edge_usage_journeys], start=[])))

    @property
    def edge_computers(self) -> List[EdgeComputer]:
        return [hw for hw in self.edge_devices if isinstance(hw, EdgeComputer)]

    @property
    def storages(self) -> List[Storage]:
        return list(dict.fromkeys([server.storage for server in self.servers]))

    @property
    def edge_storages(self) -> List[EdgeStorage]:
        edge_storages = []
        for edge_device in self.edge_devices:
            for component in edge_device.components:
                if isinstance(component, EdgeStorage):
                    edge_storages.append(component)
        return list(dict.fromkeys(edge_storages))

    @staticmethod
    def get_efootprint_obj_by_name(
            efootprint_obj_name: str, efootprint_obj_list: List[ModelingObject]) -> Optional[ModelingObject]:
        for efootprint_obj in efootprint_obj_list:
            if efootprint_obj.name == efootprint_obj_name:
                return efootprint_obj
        return None

    def _objects_by_category(self):
        from efootprint.all_classes_in_order import OBJECT_CATEGORIES
        result = {category: [] for category in OBJECT_CATEGORIES}
        for obj in self.all_linked_objects:
            for category_name, category_classes in OBJECT_CATEGORIES.items():
                if any(isinstance(obj, cls) for cls in category_classes):
                    result[category_name].append(obj)
                    break
        return result

    @property
    def manufacturing_footprints(self) -> Dict[str, Dict[str, ExplainableHourlyQuantities]]:
        return {category: {obj: obj.instances_manufacturing_footprint for obj in objs
                           if hasattr(obj, "instances_manufacturing_footprint")}
                for category, objs in self._objects_by_category().items()}

    @property
    def use_footprints(self) -> Dict[str, Dict[str, ExplainableHourlyQuantities]]:
        return {category: {obj: obj.use_footprint for obj in objs if hasattr(obj, "use_footprint")}
                for category, objs in self._objects_by_category().items()}

    @property
    def total_manufacturing_footprints(self) -> Dict[str, ExplainableHourlyQuantities]:
        return {category: sum(objs.values(), start=EmptyExplainableObject()).to(u.kg).set_label(
            f"{category} total manufacturing footprint")
            for category, objs in self.manufacturing_footprints.items()}

    @property
    def total_use_footprints(self) -> Dict[str, ExplainableHourlyQuantities]:
        return {category: sum(objs.values(), start=EmptyExplainableObject()).to(u.kg).set_label(
            f"{category} total use footprint")
            for category, objs in self.use_footprints.items()}

    @staticmethod
    def sum_and_remove_empty_explainable_object(expl_obj):
        tmp_sum = expl_obj.sum()
        if isinstance(tmp_sum, EmptyExplainableObject):
            tmp_sum = ExplainableQuantity(0 * u.kg, "null value")

        return tmp_sum

    @property
    def manufacturing_footprint_sum_over_period(self) -> Dict[str, Dict[ModelingObject, ExplainableQuantity]]:
        fab_footprints_sum = {}
        for category_key, category_dict in self.manufacturing_footprints.items():
            fab_footprints_sum[category_key] = {
                obj_key: self.sum_and_remove_empty_explainable_object(obj_value).to(u.kg).set_label(
                    f"{obj_key.name} manufacturing footprints summed over modeling period")
                for obj_key, obj_value in category_dict.items()
            }

        return fab_footprints_sum

    @property
    def use_footprint_sum_over_period(self) -> Dict[str, Dict[ModelingObject, ExplainableQuantity]]:
        use_footprints_sum = {}
        for key, dict_value in self.use_footprints.items():
            use_footprints_sum[key] = {
                obj_key: self.sum_and_remove_empty_explainable_object(obj_value).to(u.kg).set_label(
                    f"{obj_key.name} use footprints summed over modeling period")
                for obj_key, obj_value in dict_value.items()
            }

        return use_footprints_sum

    @property
    def total_manufacturing_footprint_sum_over_period(self) -> Dict[str, ExplainableQuantity]:
        fab_footprints = {
            object_category: self.sum_and_remove_empty_explainable_object(category_value).to(u.kg).set_label(
                f"{object_category} total manufacturing footprints summed over modeling period")
            for object_category, category_value in self.total_manufacturing_footprints.items()
        }

        return ExplainableObjectDict(fab_footprints)

    @property
    def total_use_footprint_sum_over_period(self) -> Dict[str, ExplainableQuantity]:
        use_footprints = {
            object_category: self.sum_and_remove_empty_explainable_object(category_value).to(u.kg).set_label(
                f"{object_category} total use footprints summed over modeling period")
            for object_category, category_value in self.total_use_footprints.items()
        }

        return ExplainableObjectDict(use_footprints)

    @computed_attribute(serialize=True)
    def total_footprint(self):
        """Total system carbon footprint as an hourly timeseries, summing manufacturing and use footprints across every category of object (servers, storages, devices, networks, edge components)."""
        # Relationship edits can change containment after construction, so validate again at the footprint boundary.
        self.check_no_object_to_link_is_already_linked_to_another_system()
        # Snapshot the category breakdown once. Without this, `self.manufacturing_footprints` and
        # `self.use_footprints` each rebuild `_objects_by_category()` (which walks `all_linked_objects`
        # and re-derives jobs/servers/etc. from scratch), and the `for key in self.manufacturing_footprints`
        # iteration would do it a third time. Each rebuild costs ~3 ms on a system of ~200 objects.
        categories = self._objects_by_category()
        fab = {category: [obj.instances_manufacturing_footprint for obj in objs
                          if hasattr(obj, "instances_manufacturing_footprint")]
               for category, objs in categories.items()}
        energy = {category: [obj.use_footprint for obj in objs
                             if hasattr(obj, "use_footprint")]
                  for category, objs in categories.items()}
        total_footprint = sum(
            [sum(fab[key]) + sum(energy[key]) for key in fab],
            start=EmptyExplainableObject(),
        ).to(u.kg).set_label("Total carbon footprint")

        return total_footprint

    @computed_structure(serialize=True)
    def impact_repartition_matrix(self) -> tuple:
        """The condensed impact-repartition summary: one dict-encoded row per attribution atom of the
        system's impact sources — (source, stream, cell coordinate ids, usage pattern, phase) with the
        atom's value reduced to its period sum in kg. Sankey folds and repartition reads run over these
        summed scalars; the hourly attribution reads keep folding the live atoms."""
        rows = []
        for source in attribution_sources(self):
            rows += source.impact_repartition_rows
            evict_attribution_source_intermediates(source)
        return tuple(rows)

    def compare_to(self, other: "System"):
        """Return a {class:SystemComparison} of this system against ``other`` — the notebook entry point for the comparison capability (totals + deltas, per-(category, phase) decomposition, aligned/cumulative time-series, input diff)."""
        from efootprint.comparison.system_comparison import SystemComparison
        return SystemComparison(self, other)

    @property
    def has_version_baseline(self) -> bool:
        """True when this system was loaded from a file saved by another library version that stored
        computed values: those values are retained in memory as an "as computed by vX" baseline
        (never re-serialized) instead of being trusted as caches."""
        return self.__dict__.get("_version_baseline") is not None

    def compare_to_version_baseline(self):
        """Return a {class:SystemComparison} of this system (recomputed by the current library version on
        read) against its retained "as computed by vX" baseline, so methodology or upstream-data drift
        introduced by a library upgrade is quantified with the standard comparison machinery. Only
        available on systems loaded from a file saved by a different library version; the baseline is
        session-scoped — the old file itself is the durable record."""
        baseline = self.__dict__.get("_version_baseline")
        if baseline is None:
            raise ValueError(
                f"{self.name} carries no version baseline: baselines only exist on systems loaded from a "
                f"file saved by a different library version that stored computed values.")
        from copy import copy as copy_value
        from efootprint.abstract_modeling_classes.reactive_core import computed_slots, computed_structures
        from efootprint.api_utils.json_to_system import load_system_document
        from efootprint.api_utils.system_to_json import system_to_json
        from efootprint.comparison.duplication import assign_fresh_system_id
        from efootprint.comparison.system_comparison import SystemComparison

        # Inputs-only duplicate: the baseline system must carry the stored vX values and nothing
        # computed by the current version.
        class_obj_dict, flat_obj_dict, _ = load_system_document(system_to_json(self, save_computed_state=False))
        baseline_system = assign_fresh_system_id(next(iter(class_obj_dict["System"].values())))
        baseline_system.name = f"{self.name} as computed by v{baseline['efootprint_version']}"

        for (container_id, attr_name, key_id), value in baseline["values"].items():
            container = flat_obj_dict.get(container_id)
            if container is None:
                # Upgrade handlers may drop objects entirely (e.g. suppressed classes); their stored
                # values have no current counterpart to compare against.
                continue
            declared_computed_slots = computed_slots(container.efootprint_class)
            declared_computed_structures = computed_structures(container.efootprint_class)
            if attr_name in declared_computed_slots:
                descriptor = declared_computed_slots[attr_name]
                if key_id is not None:
                    if key_id in flat_obj_dict:
                        descriptor.attach_element_cached_value(container, flat_obj_dict[key_id], copy_value(value))
                else:
                    descriptor.attach_cached_value(container, copy_value(value))
            elif attr_name in declared_computed_structures:
                declared_computed_structures[attr_name].attach_cached_value(
                    container, tuple(value) if isinstance(value, list) else value)

        return SystemComparison(baseline_system, self)

    def plot_footprints_by_category_and_object(self, filename=None, height=400, width=800, notebook=True):
        with requires_extra("viz"):
            import plotly.graph_objects as go
            import plotly

        fab_footprints = self.manufacturing_footprint_sum_over_period
        use_footprints = self.use_footprint_sum_over_period
        total_footprint = self.total_footprint
        total_footprint_sum_display = total_footprint.sum().display_quantity
        chart_unit = total_footprint_sum_display.units

        fig = go.Figure()
        magnitude_by_category_and_type = {}
        for footprint_type, footprints in (("Electricity", use_footprints), ("Manufacturing", fab_footprints)):
            categories, magnitudes, hover_data = [], [], []
            for category in fab_footprints:
                for obj, expl_quantity in sorted(footprints[category].items(), key=lambda x: x[0].name):
                    magnitude = float(expl_quantity.value.to(chart_unit).magnitude)
                    categories.append(category)
                    magnitudes.append(magnitude)
                    hover_data.append((obj.name, display_quantity_as_str(expl_quantity.display_quantity)))
                    key = (category, footprint_type)
                    magnitude_by_category_and_type[key] = magnitude_by_category_and_type.get(key, 0) + magnitude
            if categories:
                # Bars of one trace that share a category are stacked by plotly: one segment per object.
                fig.add_trace(go.Bar(
                    name=footprint_type, x=categories, y=magnitudes, customdata=hover_data,
                    hovertemplate="Object=%{customdata[0]}<br>Amount=%{customdata[1]}<extra></extra>"))

        def category_magnitude(category):
            return sum(
                magnitude for (cat, _), magnitude in magnitude_by_category_and_type.items() if cat == category)

        legend_alignment, legend_x = ("right", 0.98) if category_magnitude("Servers") > category_magnitude("Devices") \
            else ("left", 0.02)
        start_date = total_footprint.start_date
        end_date = start_date + timedelta(hours=len(total_footprint.value) - 1)
        fig.update_layout(
            barmode="group", height=height, width=width, template="plotly_white",
            xaxis_title="Category", yaxis_title=f"{human_readable_unit(chart_unit)} CO2 emissions",
            legend={"orientation": "v", "yanchor": "top", "y": 1.02, "xanchor": legend_alignment, "x": legend_x,
                    "title": ""},
            title={"text": f"Total CO2 emissions from {start_date.date()} to {end_date.date()}: "
                           f"{display_quantity_as_str(total_footprint_sum_display)}",
                   "x": 0.5, "y": 0.9, "xanchor": "center", "yanchor": "top"}
        )

        # Add annotations (percentages per category and type)
        total_magnitude = sum(magnitude_by_category_and_type.values())
        for (category, footprint_type), magnitude in sorted(magnitude_by_category_and_type.items()):
            fig.add_annotation(
                x=category, y=magnitude, text=f"{int(magnitude / total_magnitude * 100)}%", showarrow=False,
                yshift=10, xshift=30 if footprint_type == "Manufacturing" else -30)

        if notebook and filename is None:
            filename = f"{self.name} footprints.html"

        if filename is not None:
            plotly.offline.plot(fig, filename=filename, auto_open=False, include_plotlyjs="cdn")

        if notebook:
            from IPython.display import HTML
            return HTML(filename)

        return fig
