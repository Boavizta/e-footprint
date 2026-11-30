# Model an e-commerce service

A shopper browses a catalogue, adds one item to a cart and checks out. A web
application calls a product database at each step. We will construct that service,
inspect its carbon footprint, try a smaller page payload on a duplicate, and export
models for the e-footprint interface.

This is an illustrative sizing exercise, not a measured assessment. Both countries
use the same laptop, Wi-Fi and shopping journey; country affects the user's
electricity mix. Each country starts at 1.8 million journeys per year, growing 8%
annually over three years from January 2025. The total is twice the per-country
volume. Change these assumptions to describe your service.

## Before running

Install `efootprint` in your Python environment. For the optional chart and graph
cells install `efootprint[viz]` and run in Jupyter/IPython. The source and the
version without plots also run as ordinary Python. Boavizta-backed server sizing
normally queries its API; `efootprint[boaviztapi]` supplies the optional offline
fallback. No model is regenerated merely by reading this file.


```python
from efootprint.abstract_modeling_classes.source_objects import SourceObject, SourceValue
from efootprint.builders.hardware.boavizta_cloud_server import BoaviztaCloudServer
from efootprint.builders.timeseries import ExplainableHourlyQuantitiesFromFormInputs
from efootprint.constants.countries import Countries
from efootprint.constants.sources import Sources
from efootprint.constants.units import u
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.network import Network
from efootprint.core.hardware.server_base import ServerTypes
from efootprint.core.hardware.storage import Storage
from efootprint.core.system import System
from efootprint.core.usage.job import Job
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern
from efootprint.comparison.duplication import duplicate_system
from efootprint.core import attribution
from efootprint.core.lifecycle_phases import LifeCyclePhases
from efootprint.narrate import built
from pathlib import Path

built("executable-modeling-documentation#ecommerce-tutorial:sequential-source")
built("executable-modeling-documentation#focused-guides:shared-sections")

# Choose the destination for files you export in the final section.
output_dir = Path("ecommerce_outputs")
include_calculated_values = False
```

    2026-11-30 17:10:27,573 - INFO - Imported BoaviztaCloudServer in 0.03238 seconds.


## Model the database

A database is a server, storage and query jobs. The product database uses an
on-premise server: its provisioned capacity stays available across the modeled
period. A Scaleway `ent1-l` Boavizta hardware profile is a sizing proxy, not a
claim that the physical database is hosted by Scaleway. Its electricity assumption
is 100 g CO2-eq/kWh. Idle power keeps the builder's zero default; replace it with
a measured value when available.

Start with 200 GB stored. Baseline RAM and CPU describe background engine work;
each query job adds its per-occurrence resource needs and data growth. Storage
accounts for its own hardware and energy, so do not add those again to the server.
These are illustrative values to replace with measurements.

[Load the full e-commerce scenario](https://e-footprint.boavizta.org/example/ecommerce/).
The [complete tutorial](https://boavizta.github.io/e-footprint/tutorial/#geographic-demand) connects queries to demand,
inspects results, compares a duplicate and exports models for the interface.


```python
db_storage = Storage.from_defaults(
    "Product database storage", base_storage_need=SourceValue(200 * u.GB_stored))
db_server = BoaviztaCloudServer.from_defaults(
    "Product database server", server_type=ServerTypes.on_premise(),
    provider=SourceObject("scaleway"),
    instance_type=SourceObject("ent1-l"),
    base_ram_consumption=SourceValue(2 * u.GB_ram),
    base_compute_consumption=SourceValue(0.1 * u.cpu_core),
    average_carbon_intensity=SourceValue(100 * u.g / u.kWh),
    storage=db_storage)

read_catalog = Job(
    "Read product catalog", server=db_server,
    request_duration=SourceValue(20 * u.ms),
    compute_needed=SourceValue(0.1 * u.cpu_core),
    ram_needed=SourceValue(20 * u.MB_ram),
    data_transferred=SourceValue(5 * u.kB),
    data_stored=SourceValue(0 * u.kB_stored))

write_cart = Job(
    "Write cart row", server=db_server,
    request_duration=SourceValue(40 * u.ms),
    compute_needed=SourceValue(0.2 * u.cpu_core),
    ram_needed=SourceValue(50 * u.MB_ram),
    data_transferred=SourceValue(2 * u.kB),
    data_stored=SourceValue(2 * u.kB_stored))

write_order = Job(
    "Write order row", server=db_server,
    request_duration=SourceValue(80 * u.ms),
    compute_needed=SourceValue(0.25 * u.cpu_core),
    ram_needed=SourceValue(80 * u.MB_ram),
    data_transferred=SourceValue(8 * u.kB),
    data_stored=SourceValue(10 * u.kB_stored))
```

## Model the web application

The autoscaling web tier uses a Scaleway `ent1-s` hardware reference, 1 GB local
data and the same explicit electricity assumption as the database. Background
RAM/CPU needs are separate from the web jobs below. Their durations, concurrent
resource needs and transferred/stored quantities are illustrative per request.


```python
web_storage = Storage.from_defaults(
    "Web app local storage", base_storage_need=SourceValue(1 * u.GB_stored))
web_server = BoaviztaCloudServer.from_defaults(
    "Web application server", server_type=ServerTypes.autoscaling(),
    provider=SourceObject("scaleway"),
    instance_type=SourceObject("ent1-s"),
    base_ram_consumption=SourceValue(4 * u.GB_ram),
    base_compute_consumption=SourceValue(0.2 * u.cpu_core),
    average_carbon_intensity=SourceValue(100 * u.g / u.kWh),
    storage=web_storage)

serve_catalog = Job(
    "Serve catalog page", server=web_server,
    request_duration=SourceValue(120 * u.ms),
    compute_needed=SourceValue(0.1 * u.cpu_core),
    ram_needed=SourceValue(80 * u.MB_ram),
    data_transferred=SourceValue(1.5 * u.MB),
    data_stored=SourceValue(0 * u.kB_stored))

update_cart = Job(
    "Update cart", server=web_server,
    request_duration=SourceValue(60 * u.ms),
    compute_needed=SourceValue(0.05 * u.cpu_core),
    ram_needed=SourceValue(40 * u.MB_ram),
    data_transferred=SourceValue(30 * u.kB),
    data_stored=SourceValue(0 * u.kB_stored))

submit_order = Job(
    "Submit order", server=web_server,
    request_duration=SourceValue(200 * u.ms),
    compute_needed=SourceValue(0.15 * u.cpu_core),
    ram_needed=SourceValue(120 * u.MB_ram),
    data_transferred=SourceValue(80 * u.kB),
    data_stored=SourceValue(0 * u.kB_stored))
```

## Connect web and database jobs

A shopper browses a catalogue, updates a cart and submits an order, once each.
Each step includes the calling web job and its database query. This counts
server-to-server work without inventing a separate user journey. The database
remains provisioned; only the web server scales with demand in this example.

Continue with the [full tutorial](https://boavizta.github.io/e-footprint/tutorial/#geographic-demand) to attach editable
geographic demand, inspect totals, compare a duplicate and export the model.
[Load this scenario in the interface](https://e-footprint.boavizta.org/example/ecommerce/).


```python
browse_step = UsageJourneyStep.from_defaults(
    "Browse the catalog", jobs=[serve_catalog, read_catalog])
cart_step = UsageJourneyStep.from_defaults(
    "Add an item to the cart", jobs=[update_cart, write_cart])
checkout_step = UsageJourneyStep.from_defaults(
    "Check out", jobs=[submit_order, write_order])
journey = UsageJourney("Shopping journey", uj_steps=[browse_step, cart_step, checkout_step])
```

## Geographic demand

The volume builder spreads the annual starting volume across hours and applies the
stated growth. It does not introduce shopping-hour peaks, weekends or seasonal
sales. That smooth profile matters when sizing provisioned capacity. All form
inputs stay editable in the interface.

Custom hourly timeseries are also supported. Their values cannot be manually edited
in the interface: change them in Python and re-export the model instead.


```python
shopper_volume = {
    "start_date": "2025-01-01",
    "modeling_duration_value": 3,
    "modeling_duration_unit": "year",
    "initial_volume": 1800000,
    "initial_volume_timespan": "year",
    "net_growth_rate_in_percentage": 8,
    "net_growth_rate_timespan": "year",
}
laptop = Device.laptop()
wifi = Network.wifi_network()
france_shoppers = UsagePattern(
    "Daily shoppers in France", [journey], [laptop], wifi,
    Countries.FRANCE(),
    ExplainableHourlyQuantitiesFromFormInputs(shopper_volume, source=Sources.USER_DATA))
us_shoppers = UsagePattern(
    "Daily shoppers in the US", [journey], [laptop], wifi,
    Countries.UNITED_STATES(),
    ExplainableHourlyQuantitiesFromFormInputs(shopper_volume, source=Sources.USER_DATA))

system = System("E-commerce web and database system", [france_shoppers, us_shoppers], edge_usage_patterns=[])
```

    2026-11-30 17:10:27,773 - INFO - Called GET https://api.boavizta.org/v1/cloud/instance with params {'provider': 'scaleway', 'instance_type': 'ent1-s'} in 80 ms.


    2026-11-30 17:10:27,845 - INFO - Called GET https://api.boavizta.org/v1/cloud/instance with params {'provider': 'scaleway', 'instance_type': 'ent1-l'} in 70 ms.


## Inspect numerical results

`system` is now the complete original model. Its inputs form the packaged starter;
later calculations and experiments do not redefine that baseline. Footprints below
cover the modeled period, with manufacturing allocated by the model and use-phase
electricity. Start with totals, then ask which usage and infrastructure contribute.


```python
print("Period total:", system.total_footprint.sum().display_quantity)
print("Manufacturing:", sum(system.total_manufacturing_footprint_sum_over_period.values()).display_quantity)
print("Use-phase electricity:", sum(system.total_use_footprint_sum_over_period.values()).display_quantity)
for shoppers in (france_shoppers, us_shoppers):
    attributed = sum(
        (attribution.attributed_footprint(shoppers, phase) for phase in LifeCyclePhases)
    )
    print(shoppers.name, attributed.sum().display_quantity)
```

    Period total: 12.7 metric_ton
    Manufacturing: 6.3 metric_ton
    Use-phase electricity: 6.44 metric_ton
    Daily shoppers in France 3.81 metric_ton
    Daily shoppers in the US 8.93 metric_ton


## Optional footprint chart

The chart separates physical impact sources. It complements the numerical totals;
it is not needed for computing or exporting a model. Its resource file is displayed
explicitly here so documentation keeps the chart beside this explanation.


```python
from IPython.display import IFrame, display

system.plot_footprints_by_category_and_object(filename="ecommerce_footprints.html", notebook=False)
display(IFrame("ecommerce_footprints.html", width="100%", height=470))
```



<iframe
    width="100%"
    height="470"
    src="tutorial_files/ecommerce_footprints.html"
    frameborder="0"
    allowfullscreen
    referrerpolicy="strict-origin-when-cross-origin"

></iframe>



## Follow footprint allocation

Read the Sankey from physical sources toward the activities they support: hardware
and electricity are allocated to jobs, journey steps and shoppers. The two country
patterns share the same servers and database jobs. Their flows explain allocation,
rather than additional emissions created at each step.

Each successive column redistributes the same period total. Do not add columns:
that would count the footprint repeatedly. Hover over a flow to inspect its amount;
small contributions may be grouped to keep the diagram readable.


```python
built("executable-modeling-documentation#web-analysis:sankey")
from efootprint.utils.impact_repartition import ImpactRepartitionSankey

ImpactRepartitionSankey(system).figure(filename="ecommerce_sankey.html", height=650, width=1100)
display(IFrame("ecommerce_sankey.html", width="100%", height=700))
```

    2026-11-30 17:10:28,035 - INFO - Function build took 12.3 ms to execute.


    2026-11-30 17:10:28,070 - INFO - Function figure took 47.8 ms to execute.




<iframe
    width="100%"
    height="700"
    src="tutorial_files/ecommerce_sankey.html"
    frameborder="0"
    allowfullscreen
    referrerpolicy="strict-origin-when-cross-origin"

></iframe>



## Inspect the shopping relationships

This view starts at the French shopping pattern, following its journey, three
steps, jobs and shared web/database infrastructure. A line is a modeled
relationship, not a quantity of emissions. The US pattern uses the same journey;
it is outside this view because we started from one pattern.

Countries, end-user devices, network and storage are hidden here to focus on the
service call structure. They remain in the model and in its footprint.


```python
built("executable-modeling-documentation#web-analysis:relationships")
france_shoppers.object_relationship_graph_to_file(
    filename="ecommerce_relationships.html", notebook=True, width="100%", height="550px",
    classes_to_ignore=["System", "Country", "Device", "Network", "Storage"],
)
display(IFrame("ecommerce_relationships.html", width="100%", height=600))
```

    ecommerce_relationships.html




<iframe
    width="100%"
    height="600"
    src="tutorial_files/ecommerce_relationships.html"
    frameborder="0"
    allowfullscreen
    referrerpolicy="strict-origin-when-cross-origin"

></iframe>



## Follow a calculation

Explainability connects quantities to their inputs and sources. Inspect a short
server-power explanation first. The reference profile comes from Boavizta;
changing the provider or instance type changes this input to the footprint.


```python
print(web_server.power.explain())
```

    Power
    =
    data extraction from (API call response)
    =
    data extraction from ({'impacts': {'gwp': {'unit': 'kgCO2eq', 'description': 'Tota...)
    =
    33.7 W


The optional graph follows the same quantity. A bounded depth keeps this view
readable; numerical calculation and text explanations need no plotting packages.


```python
web_server.power.calculus_graph_to_file(filename="ecommerce_power_graph.html", notebook=True, max_depth=3, width="100%", height="450px")
display(IFrame("ecommerce_power_graph.html", width="100%", height=500))
```

    ecommerce_power_graph.html




<iframe
    width="100%"
    height="500"
    src="tutorial_files/ecommerce_power_graph.html"
    frameborder="0"
    allowfullscreen
    referrerpolicy="strict-origin-when-cross-origin"

></iframe>



## Read hourly and cumulative server footprints

The first curve shows the web server's electricity footprint in each hourly bin;
the second sums those bins from the start. The axes use a suitable mass unit of
CO2-eq: an hourly point is the amount for that hour, while a cumulative point is
the amount since the model began. Neither curve includes manufacturing.

The smooth demand builder produces smooth growth rather than daily shopping
peaks. Capacity changes may still create steps as another server is provisioned.
This is the shared web server across both countries, not one shopper's allocated
share. A rising cumulative curve does not by itself mean hourly impact is rising.


```python
built("executable-modeling-documentation#web-analysis:footprint-timeline")
web_server.use_footprint.plot(filepath="ecommerce_hourly_use.png", plt_show=True)
web_server.use_footprint.plot(filepath="ecommerce_cumulative_use.png", cumsum=True, plt_show=True)
```


    
![png](tutorial_files/tutorial_24_0.png)
    



    
![png](tutorial_files/tutorial_24_1.png)
    





    (<Figure size 1000x400 with 1 Axes>,
     <Axes: title={'center': 'Cumulative hourly use footprint'}, ylabel='g'>)



## Compare a smaller catalogue page

Duplicate the original before changing an assumption. Corresponding objects retain
their IDs, and the duplicate system gets its own ID, allowing the interface to pair
objects in a comparison. Halve the catalogue response from 1.5 MB to 0.75 MB while
keeping traffic and the rest of the service unchanged. The resulting difference is
conditional on these assumptions; it is not a measured saving.


```python
smaller_pages = duplicate_system(system)
smaller_pages.name = "E-commerce with smaller catalogue pages"
variant_catalog_job = next(
    obj for obj in smaller_pages.all_linked_objects if obj.id == serve_catalog.id
)
variant_catalog_job.data_transferred = SourceValue(0.75 * u.MB)
print("Original:", system.total_footprint.sum().display_quantity)
print("Smaller pages:", smaller_pages.total_footprint.sum().display_quantity)
print("Difference:", (smaller_pages.total_footprint - system.total_footprint).sum().display_quantity)
```

    2026-11-30 17:10:28,542 - INFO - 1 changes affected 10 reactive slots in 0.2 ms.


    Original: 12.7 metric_ton
    Smaller pages: 12.6 metric_ton
    Difference: -93.6 kilogram


## Export to the interface

Choose `output_dir` near the start before running this section. Load the single
JSON model in the [e-footprint interface](https://e-footprint.boavizta.org/) to
inspect or edit it there. The comparison file holds the original first and the
smaller-page variant second. Plotting is independent: these exports work in the
sequence without plots too.

Inputs-only is a valid single-model import and keeps the file small. Set
`include_calculated_values = True` to explicitly materialize all serializable
calculated values before export. Serialization itself does not compute missing
results. Comparison files include the values already cached on each system;
materializing first gives a complete snapshot for both models.

These are reader-selected output files, separate from regenerating the packaged
starter, which saves only the initial construction with deterministic IDs.


```python
built("executable-modeling-documentation#interface-exports:web-files")
from efootprint.api_utils.system_to_json import (
    materialize_serialized_state, system_to_json, systems_to_json,
)

output_dir.mkdir(parents=True, exist_ok=True)
if include_calculated_values:
    materialize_serialized_state(system)
    materialize_serialized_state(smaller_pages)
system_to_json(
    system, save_computed_state=include_calculated_values,
    output_filepath=str(output_dir / "ecommerce.json"),
)
systems_to_json(
    [system, smaller_pages], output_filepath=str(output_dir / "ecommerce_comparison.json"),
)
print("Exported model and reference-first comparison to", output_dir.resolve())
```

    Exported model and reference-first comparison to /private/var/folders/3y/nw_bw6rd2x1f6shhhz27fndh0000gp/T/efootprint-ecommerce-3nycnom_/ecommerce_outputs

