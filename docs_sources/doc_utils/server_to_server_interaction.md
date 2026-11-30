# How to model server-to-server interaction

A user action can trigger work on several services: the web application may call
a database, which may call another backend. Include the downstream work when
describing the action, even when the user's device never contacts it directly.

[Load the full e-commerce scenario](https://e-footprint.boavizta.org/example/ecommerce/).

## Describe all work triggered by the action

List the direct and transitive [jobs](Job.md) on the upstream
[UsageJourneyStep](UsageJourneyStep.md). Each job points to the
[server](Server.md) that performs it. This describes the work caused by one
occurrence of the step; it does not execute live service requests.

For example, browsing a catalogue triggers a web job and a database query.
Both belong to the browse step. If an action triggers several different queries,
include each query job. For repeated calls to the same operation, `jobs` accepts
a mapping from each job to its dimensionless `SourceValue` call count. A plain
list gives each listed job one occurrence.

Reuse a job object across steps when its per-call resource needs are the same.
Sharing its definition keeps those inputs in one place; each triggering step
still contributes its own executions. Likewise, pass the same server object to
jobs that share hardware rather than creating a new server for every call.

## Work through a web request and its database query

The example first defines the database and application jobs, then connects them
in journey steps. In `browse_step`, `serve_catalog` and `read_catalog` describe
the two services involved in one action. Cart and checkout work follow the same
pattern. Their transferred data and retained data are separate inputs.

The setup uses the same on-premise database and autoscaling web server as the
complete tutorial. See the [database guide](database_modeling.md) for engine,
storage and query assumptions. The cells below include their setup so you can
run the example in order.

<!-- worked-example -->

## Choose useful modeling granularity

The resulting journey connects work to infrastructure. A usage pattern will
provide its volume; the complete tutorial continues with that step and result
inspection.

Start with enough detail to capture the important contributors and the changes
you want to compare. Several small operations can be represented by one
aggregate job when that preserves the relevant resource use. Split them when
their costs, call counts or behavior differ in a way that affects the result.
The [methodology](methodology.md) explains this iterative approach.

## Pitfalls

- **Missing fan-out.** One frontend action may trigger several backend calls.
  Counting only the user-facing job omits that work.
- **Counting an aggregate and its parts.** If one job already includes downstream
  resource use, listing those same operations separately counts them again.
  Choose one representation for each piece of work.
- **Duplicating shared hardware.** Separate servers represent separate hardware
  resources. Reuse the server when several jobs run on the same infrastructure.
- **Confusing reuse with frequency.** Reusing a job does not combine all its calls
  into one occurrence. Check its count in each triggering step, especially when
  a request repeats the same query.
