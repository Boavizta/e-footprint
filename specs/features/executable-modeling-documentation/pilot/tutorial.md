# Model an e-commerce service

A shopper browses a catalogue, adds an item to a cart and checks out. Model the
web application and its database, inspect their footprint, then compare a
smaller page payload.

The assumptions are illustrative. Both countries use the same laptop, network
and shopping journey; their electricity mixes differ. Replace these inputs with
measurements for your service.

## Before running

Install `efootprint`. Optional charts and graphs also need `efootprint[viz]`
and Jupyter/IPython. Server sizing uses the Boavizta API;
`efootprint[boaviztapi]` adds an offline fallback.


```python
from efootprint.abstract_modeling_classes.source_objects import SourceObject, SourceValue
from efootprint.builders.hardware.boavizta_cloud_server import BoaviztaCloudServer
from efootprint.constants.units import u
from efootprint.core.hardware.server_base import ServerTypes
from efootprint.core.hardware.storage import Storage
from efootprint.core.usage.job import Job
from efootprint.narrate import built
built("executable-modeling-documentation#ecommerce-tutorial:sequential-source")
built("executable-modeling-documentation#focused-guides:shared-sections")
```

    2026-11-30 18:49:50,197 - INFO - Imported BoaviztaCloudServer in 0.04580 seconds.



```python
from efootprint.builders.timeseries import ExplainableHourlyQuantitiesFromFormInputs
from efootprint.constants.countries import Countries
from efootprint.constants.sources import Sources
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.network import Network
from efootprint.core.system import System
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
from efootprint.core.usage.usage_pattern import UsagePattern
from efootprint.comparison.duplication import duplicate_system
from efootprint.core import attribution
from efootprint.core.lifecycle_phases import LifeCyclePhases
from pathlib import Path

# Choose the destination for files you export in the final section.
output_dir = Path("ecommerce_outputs")
include_calculated_values = False
```

## Model the database

The database stays provisioned throughout the modeled period. The Boavizta
profile is a hardware sizing proxy; it does not identify the database's host.
Idle power defaults to zero here, so supply a measured value for an assessment.

Separate background engine needs from per-query work and data growth. Storage
accounts for its own hardware and energy; do not count those volumes again on
the server.

[Load the full e-commerce scenario](https://e-footprint.boavizta.org/example/ecommerce/).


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

The web tier scales with demand, while the database stays provisioned. Its
background resource needs are separate from the work of serving each request.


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

Put each web request and its database query in the same journey step. This
captures their combined work without inventing a separate database journey.
The example gives each shopper one browse, cart update and checkout.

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

Demand is specified per country. The generated profile smooths out shopping-hour,
weekend and seasonal peaks, which limits what it tells us about peak capacity.

Custom hourly timeseries can represent those variations. Edit them in Python
and re-export; the interface cannot manually edit their values.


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

    2026-11-30 18:49:50,434 - INFO - Called GET https://api.boavizta.org/v1/cloud/instance with params {'provider': 'scaleway', 'instance_type': 'ent1-s'} in 76 ms.


    2026-11-30 18:49:50,505 - INFO - Called GET https://api.boavizta.org/v1/cloud/instance with params {'provider': 'scaleway', 'instance_type': 'ent1-l'} in 69 ms.


## Inspect numerical results

These totals cover the full modeled period and both manufacturing and use.
Compare the country contributions, then inspect the infrastructure behind them.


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

Use this breakdown by physical source to identify the largest contributors.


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

The Sankey connects physical sources to the jobs, journey steps and shoppers
they support. Both country patterns share the web server and database jobs.

Successive columns allocate the same period total. Adding their totals would
count the footprint repeatedly. Hover over flows for amounts; small
contributions may be grouped.


```python
built("executable-modeling-documentation#web-analysis:sankey")
from efootprint.utils.impact_repartition import ImpactRepartitionSankey

ImpactRepartitionSankey(system).figure(filename="ecommerce_sankey.html", height=650, width=1100)
display(IFrame("ecommerce_sankey.html", width="100%", height=700))
```

    2026-11-30 18:49:50,727 - INFO - Function build took 16.8 ms to execute.


    2026-11-30 18:49:50,773 - INFO - Function figure took 63.0 ms to execute.




<iframe
    width="100%"
    height="700"
    src="tutorial_files/ecommerce_sankey.html"
    frameborder="0"
    allowfullscreen
    referrerpolicy="strict-origin-when-cross-origin"

></iframe>



## Inspect the shopping relationships

This view follows the French shopping pattern through its journey, jobs and
shared infrastructure. Lines show modeled relationships, not emission quantities.
The US pattern shares the journey but is outside this view.

Country, devices, network and storage are hidden to focus on service calls.
They still contribute to the footprint.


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

Trace the server's power estimate to its inputs and sources. Here it comes from
a Boavizta hardware profile; changing that profile changes the estimate.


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


The graph expands the same calculation. Its depth is limited for readability.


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

The hourly curve shows electricity-related emissions for each hour. The cumulative
curve sums them since the start; a rising cumulative curve alone does not mean
hourly emissions are increasing. Both use CO2-eq mass units and exclude manufacturing.

These are the shared web server's emissions across both countries. Steps can
appear when demand requires another server instance.


```python
built("executable-modeling-documentation#web-analysis:footprint-timeline")
web_server.use_footprint.plot(filepath="ecommerce_hourly_use.png", plt_show=True)
web_server.use_footprint.plot(filepath="ecommerce_cumulative_use.png", cumsum=True, plt_show=True)
```


    
![png](tutorial_files/tutorial_25_0.png)
    



    
![png](tutorial_files/tutorial_25_1.png)
    





    (<Figure size 1000x400 with 1 Axes>,
     <Axes: title={'center': 'Cumulative hourly use footprint'}, ylabel='g'>)



## Compare a smaller catalogue page

Try a smaller page payload while holding demand and the rest of the service
constant. Duplicate the model first: corresponding objects retain their IDs so
the interface can pair them in a comparison. Interpret the difference as a
scenario estimate under these assumptions.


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

    2026-11-30 18:49:51,405 - INFO - 1 changes affected 10 reactive slots in 0.2 ms.


    Original: 12.7 metric_ton
    Smaller pages: 12.6 metric_ton
    Difference: -93.6 kilogram


## Export to the interface

Set `output_dir` near the start, then load the JSON files in the
[e-footprint interface](https://e-footprint.boavizta.org/). The comparison lists
the original first and the smaller-page variant second.

The single-model export contains inputs only by default. Set
`include_calculated_values = True` for complete calculated snapshots of both
models. Otherwise, comparisons include only the calculated results already
available on each model.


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
print("Exported model and reference-first comparison to", output_dir)
```

    Exported model and reference-first comparison to ecommerce_outputs

