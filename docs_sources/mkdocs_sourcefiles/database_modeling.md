<!-- @planned agent-guidance#canonical-topics Move this canonical page into packaged documentation and serve it through the shared topic reader. -->

<!-- @planned agent-guidance#executable-doc-examples Replace how-to blocks with named executable-source regions; correct database and server-to-server constructors, storage units and required setup while retaining modeling assumptions. -->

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

Continue with the [complete tutorial](https://boavizta.github.io/e-footprint/tutorial/#geographic-demand) to attach editable geographic demand, inspect results, compare a duplicate and export models for the interface.
