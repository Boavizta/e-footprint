# %% [markdown]
# # How to reuse hardware across models
#
# Describe a server or an edge device once, then use it in every model that runs on it. An `ObjectLibrary`
# keeps reference hardware as entries, by name, apart from any model. `add` stores a copy of the object with its
# parts (a server with its storage, an edge device with its components), even of an object in use in a model, which
# keeps its own; a name an entry already has is refused. `make` gives a new copy each time it is called: call it
# once per model that uses the entry, so that each model owns its hardware and an edit in one model leaves the
# others unchanged.
#
# A library holds servers and edge devices of every class a saved model can hold, such as
# [Server](https://boavizta.github.io/e-footprint/Server/), [GPUServer](https://boavizta.github.io/e-footprint/GPUServer/), [BoaviztaCloudServer](https://boavizta.github.io/e-footprint/BoaviztaCloudServer/),
# [EdgeComputer](https://boavizta.github.io/e-footprint/EdgeComputer/) or [EdgeAppliance](https://boavizta.github.io/e-footprint/EdgeAppliance/). Other objects, a storage alone or a
# usage pattern for instance, are refused.

# %% [markdown]
# ## Add reference hardware to a library

# %%
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.api_utils.object_library import ObjectLibrary
from efootprint.builders.hardware.edge.edge_computer import EdgeComputer
from efootprint.constants.units import u
from efootprint.core.hardware.edge.edge_storage import EdgeStorage
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.server_base import ServerTypes
from efootprint.core.hardware.storage import Storage

web_server = Server.from_defaults(
    "Reference web server", server_type=ServerTypes.autoscaling(),
    storage=Storage.ssd("Reference web storage", base_storage_need=SourceValue(10 * u.GB_stored)))
gateway = EdgeComputer.from_defaults("Reference gateway", storage=EdgeStorage.from_defaults("Gateway storage"))

library = ObjectLibrary([web_server, gateway])
print(library.entries)

# %% [markdown]
# ## Make the hardware of two models
#
# Each model gets its own server from the library's entry, under a name given to `make`. The models below are two
# small web services, a shop and a blog, built the same way around the server they are given.

# %%
from efootprint.builders.timeseries import ExplainableHourlyQuantitiesFromFormInputs
from efootprint.constants.countries import Countries
from efootprint.constants.sources import Sources
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.network import Network
from efootprint.core.system import System
from efootprint.core.usage.job import Job
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern


def web_service(name, server, yearly_visits):
    """A one-step web service whose pages are served by ``server``."""
    step = UsageJourneyStep.from_defaults(f"{name} visit", jobs=[Job.from_defaults(f"{name} page", server=server)])
    journey = UsageJourney(f"{name} journey", {step: SourceValue(1 * u.dimensionless)})
    demand = ExplainableHourlyQuantitiesFromFormInputs({
        "start_date": "2025-01-01", "modeling_duration_value": 1, "modeling_duration_unit": "year",
        "initial_volume": yearly_visits, "initial_volume_timespan": "year",
        "net_growth_rate_in_percentage": 0, "net_growth_rate_timespan": "year"}, source=Sources.USER_DATA)
    usage_pattern = UsagePattern(
        f"{name} visitors", {journey: SourceValue(1 * u.dimensionless)}, [Device.laptop()],
        Network.wifi_network(), Countries.FRANCE(), demand)
    return System(name, [usage_pattern], edge_usage_patterns=[])


shop_server = library.make("Reference web server", name="Shop server")
blog_server = library.make("Reference web server", name="Blog server")
shop = web_service("Shop", shop_server, yearly_visits=1_000_000)
blog = web_service("Blog", blog_server, yearly_visits=100_000)

print("Shop footprint:", shop.total_footprint.sum())
print("Blog footprint:", blog.total_footprint.sum())

# %% [markdown]
# The two servers are separate objects. An edit of the shop's server changes the shop alone, and neither the
# blog nor the library's entry.

# %%
shop_server.lifespan = SourceValue(3 * u.year)
print("Shop server lifespan:", shop_server.lifespan.value)
print("Blog server lifespan:", blog_server.lifespan.value)
print("Library entry lifespan:", library.make("Reference web server").lifespan.value)
print("Shop footprint after the edit:", shop.total_footprint.sum())
print("Blog footprint after the edit:", blog.total_footprint.sum())

# %% [markdown]
# An entry comes with its parts: the gateway made from the library has its own copy of the entry's storage, and is
# used in an edge model like any [EdgeComputer](https://boavizta.github.io/e-footprint/EdgeComputer/). Made without a name, it takes the entry's name;
# its parts always keep the names they have in the entry.

# %%
site_gateway = library.make("Reference gateway")
print(site_gateway.name, "with its storage:", site_gateway.storage.name)

# %% [markdown]
# ## Save the library to a file of its own
#
# `object_library_to_json` writes the library to its own file, and `load_object_library` reads it back. Each
# value keeps its source, confidence and comment, and a library saved by an earlier e-footprint version is
# upgraded when it is loaded.

# %%
import json
from pathlib import Path

from efootprint.api_utils.object_library import load_object_library, object_library_to_json

output_dir = Path("reusing_hardware_outputs")
output_dir.mkdir(parents=True, exist_ok=True)
object_library_to_json(library, output_filepath=str(output_dir / "hardware_library.json"))

reloaded_library = load_object_library(json.loads((output_dir / "hardware_library.json").read_text()))
print(reloaded_library.entries)

# %% [markdown]
# ## Save the library with a model
#
# `system_to_json` takes the library as `object_library` and writes it into the model's file, under the
# `object_library` key. Loading the model leaves the library out of it; `load_object_library` reads the library
# from the model's file.

# %%
from efootprint.api_utils.system_to_json import system_to_json

system_to_json(shop, output_filepath=str(output_dir / "shop.json"), object_library=library)

shop_library = load_object_library(json.loads((output_dir / "shop.json").read_text()))
print("Shop's library:", shop_library.entries)

# %% [markdown]
# ## Save the library with the models in a workspace file
#
# `workspace_to_json` writes several models to one workspace file, the first being the reference. Pass one
# `object_library` to write it into every model's document, or a list holding a library or `None` for each model,
# in the models' order.
#
# `load_systems` gives back the models alone; `load_object_library` reads a model's library from its document
# under the file's `models` key. Given the whole workspace file, it refuses it: the file holds several models, not
# a library.

# %%
from efootprint.api_utils.json_to_system import load_systems
from efootprint.api_utils.system_to_json import workspace_to_json

workspace_to_json([shop, blog], output_filepath=str(output_dir / "workspace.json"), object_library=library)

workspace_dict = json.loads((output_dir / "workspace.json").read_text())
reloaded_shop, reloaded_blog = load_systems(workspace_dict)
blog_library = load_object_library(workspace_dict["models"][1])
print("Reloaded models:", reloaded_shop.name, "and", reloaded_blog.name)
print("Blog's library:", blog_library.entries)
