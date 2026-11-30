<!-- @planned agent-guidance#canonical-topics Move this canonical page into packaged documentation and serve it through the shared topic reader. -->

<!-- @planned agent-guidance#executable-doc-examples Use a named region from the executable example, including corrected constructors, storage units and explicit shared database setup. -->

```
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


```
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


```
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


```
browse_step = UsageJourneyStep.from_defaults(
    "Browse the catalog", jobs=[serve_catalog, read_catalog])
cart_step = UsageJourneyStep.from_defaults(
    "Add an item to the cart", jobs=[update_cart, write_cart])
checkout_step = UsageJourneyStep.from_defaults(
    "Check out", jobs=[submit_order, write_order])
journey = UsageJourney("Shopping journey", uj_steps=[browse_step, cart_step, checkout_step])
```
