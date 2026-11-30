# How to model a database

A database combines a [Server](Server.md), persistent [Storage](Storage.md) and
one [Job](Job.md) for each kind of query. e-footprint has no separate database
abstraction: describe the engine's standing needs, the data it keeps and the
operations it performs with these primitives.

## Choose the database inputs

- **Engine baseline.** Put the resources held independently of queries in
  [base_ram_consumption](Server.md#base_ram_consumption) and
  [base_compute_consumption](Server.md#base_compute_consumption). Include buffer
  pools, connection workers and background tasks such as checkpointing and
  autovacuum. Both inputs default to zero; an idle database can still need them.
- **Persistent data.** Set [base_storage_need](Storage.md#base_storage_need) to
  the existing tables and indexes at the start of the modeled period, including
  their replicas. Check
  [data_storage_duration](Storage.md#data_storage_duration) against your retention
  policy and [data_replication_factor](Storage.md#data_replication_factor) against
  the replica count for job-driven growth; that factor does not multiply the
  baseline again. Storage accounts for its hardware manufacturing and
  operating energy; counting those volumes again on the server double-counts them.
- **Each operation type.** Describe the CPU and RAM occupied by one query with
  [compute_needed](Job.md#compute_needed) and [ram_needed](Job.md#ram_needed), for
  its [request_duration](Job.md#request_duration). Separate the network payload,
  [data_transferred](Job.md#data_transferred), from the net durable growth,
  [data_stored](Job.md#data_stored). A write can transfer data and add stored data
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

<!-- worked-example -->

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

The [server-to-server guide](server_to_server_interaction.md) connects these jobs
to the calling web application. The full e-commerce scenario lets you inspect
the same model through its shopping journey, database and upstream web calls.
