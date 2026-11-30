<!-- @planned agent-guidance#canonical-topics Move this canonical page into packaged documentation and serve it through the shared topic reader. -->

<!-- @planned agent-guidance#executable-doc-examples Replace how-to blocks with named executable-source regions; correct database and server-to-server constructors, storage units and required setup while retaining modeling assumptions. -->

# How to model a database

A database combines a [Server](https://boavizta.github.io/e-footprint/Server/), persistent [Storage](https://boavizta.github.io/e-footprint/Storage/) and
one [Job](https://boavizta.github.io/e-footprint/Job/) for each kind of query. e-footprint has no separate database
abstraction: describe the engine's standing needs, the data it keeps and the
operations it performs with these primitives.

## Choose the database inputs

- **Engine baseline.** Put the resources held independently of queries in
  [base_ram_consumption](https://boavizta.github.io/e-footprint/Server/#base_ram_consumption) and
  [base_compute_consumption](https://boavizta.github.io/e-footprint/Server/#base_compute_consumption). Include buffer
  pools, connection workers and background tasks such as checkpointing and
  autovacuum. Both inputs default to zero; an idle database can still need them.
- **Persistent data.** Set [base_storage_need](https://boavizta.github.io/e-footprint/Storage/#base_storage_need) to
  the existing tables and indexes at the start of the modeled period, including
  their replicas. Check
  [data_storage_duration](https://boavizta.github.io/e-footprint/Storage/#data_storage_duration) against your retention
  policy and [data_replication_factor](https://boavizta.github.io/e-footprint/Storage/#data_replication_factor) against
  the replica count for job-driven growth; that factor does not multiply the
  baseline again. Storage accounts for its hardware manufacturing and
  operating energy; counting those volumes again on the server double-counts them.
- **Each operation type.** Describe the CPU and RAM occupied by one query with
  [compute_needed](https://boavizta.github.io/e-footprint/Job/#compute_needed) and [ram_needed](https://boavizta.github.io/e-footprint/Job/#ram_needed), for
  its [request_duration](https://boavizta.github.io/e-footprint/Job/#request_duration). Separate the network payload,
  [data_transferred](https://boavizta.github.io/e-footprint/Job/#data_transferred), from the net durable growth,
  [data_stored](https://boavizta.github.io/e-footprint/Job/#data_stored). A write can transfer data and add stored data
  in the same call; a read usually adds none.

## Run the worked example

Install `efootprint` before running the Python cells below. The server builder
normally contacts the Boavizta API to obtain a hardware profile;
`efootprint[boaviztapi]` adds its optional offline fallback. No plotting package
is needed for this guide.

The example represents the product database of an e-commerce service. It keeps
catalogue reads, cart writes and order writes as separate jobs. These values are
illustrative sizing assumptions: measure your engine and query workload, or cite
credible measurements in a `Source` attached to your input values. In particular,
check retention and replication defaults against your deployment.


```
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

## Pitfalls

- **Averaging different operations.** A single average of reads and writes hides
  their different compute needs and durable data growth. Give distinct operation
  types their own jobs and represent their frequencies in the usage journey.
- **Mixing transfer with storage.** A response payload is network traffic; only
  the net data retained by the database contributes to durable storage growth.
  Repeated reads do not store another copy of the result on each call.
- **Omitting background engine needs.** Zero baseline defaults do not establish
  that the database consumes no resources between queries. Include its standing
  RAM and CPU needs as well as its per-query work.

The [server-to-server guide](https://boavizta.github.io/e-footprint/server_to_server_interaction/) connects these jobs
to the calling web application. The full e-commerce scenario lets you inspect
the same model through its shopping journey, database and upstream web calls.

Continue with the [complete tutorial](https://boavizta.github.io/e-footprint/tutorial/#geographic-demand) to attach editable geographic demand, inspect results, compare a duplicate and export models for the interface.
