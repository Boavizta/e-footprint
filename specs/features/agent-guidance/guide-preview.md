# Agent guide — planning preview

This preview shows the default guide's reading order. Source labels and gap notes are for plan
review. The guide will assemble the canonical pages and scenario reading at build or lookup time.
See the [plan](plan.md) for what each piece supplies.

| Part | Canonical source |
|---|---|
| Purpose, scope and method | why_efootprint, efootprint_scope, methodology |
| Working with the user and editable timeseries | modeling_with_ai |
| Web and edge | web_vs_edge |
| How e-footprint updates a model | modeling_from_python |
| Complete worked model, reading results, comparison and exports | e-commerce tutorial |
| Tutorials, how-to guides and class lookup | Scenario and class registries |
| Bug-report checklist | GitHub bug-report template |

## Purpose

> Preview source: why_efootprint.md — opening

> **GAP — website framing.** The page-forward paragraph below describes the whole website article, not this selected excerpt. #guide-assembly selects a named introduction region after the canonical page separates that framing; it does not rewrite the paragraph for agents.

# Why e-footprint ?

**We define ecodesign as the process of building or maintaining a digital service while minimizing its environmental impact.** Doing it well is less a question of *what could I do?* than of *what should I do first, and what impact would that have?*: out of all the actions a team could take to reduce a service's footprint, only some move the needle — and on every service it is a *different* some. Answering *which, in what order, and with what impact* is the problem e-footprint exists to solve.

This page lays out the three strategies teams use to answer that question, why modeling is the one e-footprint focuses on, why an explicit model is necessary at all, how precise it needs to be, and what a model of a digital service must therefore contain.



## Scope

> Preview source: efootprint_scope.md — complete page

# e-footprint scope

e-footprint aims at being a digital service carbon footprint modeling tool (more on what is means later). First of all, what is a digital service ? **We call digital service any set of information technology tools that allow users to accomplish something, including all hardware, software, and peripheral equipment**. In other words, the sum of all digital services makes up the entirety of the digital world. This scope is very large and that’s why e-footprint has taken a detailed low-level approach. This fine granularity is complemented by a library of higher-level builders like the Boavizta cloud server builder (`python -m efootprint.agent_guide BoaviztaCloudServer`) that allow for the creation of objects with fewer parameters for better usability. **Of course some digital services will be harder to model with e-footprint than others, but all can be approximated**. Refer to the how-to section for more information on how to model different types of services.

Read the Why e-footprint ? (`python -m efootprint.agent_guide why_efootprint`) article to understand the need for such a tool when ecodesigning a digital service.

## Methodology

> Preview source: methodology.md — modeling, analysis and comparison

### The e-footprint methodology

#### High-level modeling then refinement
**Ecodesigning with e-footprint is an iterative process.** Since e-footprint is a modeling tool, it is possible (and advised) to **start with a very high level modeling of the studied system**. This first modeling will be very inaccurate but give useful orders of magnitude: I know that the impact potential of my ecodesign initiative will be much greater if my first modeling shows me 1000 tons of CO2 / year than if it shows only 100 kg / year, and I will size my efforts accordingly. An advantage of this approach is that it doesn’t require the installation of any tool. Then, depending on the results of this first analysis, I have 3 choices:

- **Stop modeling** because my system is too small to justify investing in ecodesigning it.
- **Invest effort to increase the granularity of my modeling** because it is not enough to guide decision.
- **Decide that the model is detailed enough** to make decisions and got to the next step.

#### Modeling analysis

The tutorials apply this analysis to a complete web service (`python -m efootprint.agent_guide ecommerce`, “Inspect numerical results”)
and edge fleet (`python -m efootprint.agent_guide iot_industrial`, “Inspect numerical results”). Start with period totals
and lifecycle phases, then examine the activities and physical sources behind them. Attribution
views redistribute the same total; their successive columns are not additional emissions. The
tutorials keep numerical inspection, optional visualizations and explicit assumptions together.

If the system is big enough, and once the model has been refined enough, comes the analysis time. It consists in **diving into the results of the model to understand where emissions come from and what the emission reduction opportunities are**. For example, if the analysis shows that much of the impact comes from the network, I can look up the network ecodesign best practices for inspiration, or simply ask the tech team.

#### Simulation and priorisation
When ecodesign opportunities or new features are considered, they are implemented as changes to the e-footprint model, e-footprint computes the new impact of the system, and the difference between the old and the new footprint is the **environmental return on investment of the action**. Since modeling often takes orders of magnitude less time than implementing, this approach allows for an efficient **prioritization of effort: you will finally be able to choose the most impactful best practice for your particular conditions** !

This simulation loop should be re-triggered at every **structuring decision** of the service lifecycle — scaling up, adding a feature (typically an AI capability), considering an ecodesign action, changing hosting — not only once after the model is first refined. Modeling before deciding puts the trade-off back on informed ground.

> **Gap.** Add guidance on uncertainty and prioritizing by absolute savings to the methodology.
> It already directs readers to the tutorials for numerical inspection.

## Working with the user

> **Gap.** Modeling with an AI agent will cover boundaries, scale, consequential assumptions,
> hosted-model questions and agreeing on an overview before writing code. It will cover choosing
> editable timeseries builders and explaining the interface's behavior with custom arrays. For a
> suspected library bug, the agent drafts a report and the user decides whether to submit it.

## Web and edge

> Preview source: web_vs_edge.md — complete page

# Web vs edge modeling

e-footprint has two paradigms for sizing environmental impact, and they
differ in what drives the model. In the **web** paradigm, a centralized
infrastructure adapts to external usage: you describe demand (page views,
requests per hour, usage journeys started per hour), and the model sizes
the servers, storage, and network that must serve it. Causality runs
**usage → infrastructure**. In the **edge** paradigm, impact comes from a
fleet of deployed units — sensors, industrial PCs, smartphones from a
manufacturer's perspective, any decentralized hardware — each with its
own recurrent behaviour over its lifetime. Causality runs
**number of units × per-unit behaviour → impact**.

In a nutshell: in the web case, infrastructure depends on usage; in the
edge case, usage depends on the number of units deployed.

## When to use which

- **Web** for centralized services consumed by humans — SaaS, e-commerce,
  content streaming. The model question is "how much infrastructure does
  this demand require?"
- **Edge** for decentralized hardware fleets — IoT, industrial
  deployments, smartphones from a manufacturer's perspective. The model
  question is "what is the cumulative impact of N units, each behaving
  like this?"
- **Mixed** when deployed devices also interact with centralized servers
  — telemetry uploads, remote configuration, firmware updates. Both
  paradigms coexist in one model.

## How the two paradigms map

Both paradigms organize the model the same way — a *pattern* selects one
or more *journeys*, which are composed of *units of work* — but each layer means
something different:

| Layer        | Web                                              | Edge                                                                 |
|--------------|--------------------------------------------------|----------------------------------------------------------------------|
| Pattern      | UsagePattern (`python -m efootprint.agent_guide UsagePattern`) — hourly rate of **pattern occurrences** in a country, with a positive weight per journey. | EdgeUsagePattern (`python -m efootprint.agent_guide EdgeUsagePattern`) — hourly rate and EdgeUsagePattern.usage_span (`python -m efootprint.agent_guide EdgeUsagePattern`) of **device deployments** in a country. |
| Journey      | UsageJourney (`python -m efootprint.agent_guide UsageJourney`) — *one visit*: a short, discrete sequence of steps. | EdgeUsageJourney (`python -m efootprint.agent_guide EdgeUsageJourney`) — a reusable functionality bundle carried by each deployment: a set of functions that can span several device types. |
| Unit of work | UsageJourneyStep (`python -m efootprint.agent_guide UsageJourneyStep`) — a discrete step with bounded UsageJourneyStep.user_time_spent (`python -m efootprint.agent_guide UsageJourneyStep`), triggering Job (`python -m efootprint.agent_guide Job`)s once per step. | EdgeFunction (`python -m efootprint.agent_guide EdgeFunction`) — a coherent feature, described by **recurring** device-side needs (RecurrentEdgeDeviceNeed (`python -m efootprint.agent_guide RecurrentEdgeDeviceNeed`)) and **recurring** server-side jobs (RecurrentServerNeed (`python -m efootprint.agent_guide RecurrentServerNeed`)) — unbounded in time. |

Reading the table top to bottom captures the difference in one line:

- **Web** is **unitary journeys × volume**: each visit is short and
  discrete; impact scales with how many *start* per hour.
- **Edge** is **recurrent functions × deployed units**: each deployment
  runs for its pattern's usage span and its bundles decompose into functions described by *what runs
  recurrently*, not by per-call payloads. The count of deployed units
  actively in service comes from the deployment schedule and the
  EdgeUsagePattern.usage_span (`python -m efootprint.agent_guide EdgeUsagePattern`) (calculated by
  EdgeUsagePattern.nb_deployments_in_parallel (`python -m efootprint.agent_guide EdgeUsagePattern`)).

## Where they meet

The bridge between paradigms is RecurrentServerNeed (`python -m efootprint.agent_guide RecurrentServerNeed`). It attaches
to an edge device and holds a per-unit weekly pattern (168 hours) of
recurrent server interaction, plus the list of Job (`python -m efootprint.agent_guide Job`) objects the
device triggers on the web side. At calculation time, the per-unit
volume is multiplied by the device's total units per deployment (its EdgeDeviceGroup (`python -m efootprint.agent_guide EdgeDeviceGroup`)
hierarchy unrolled, one when ungrouped) and by the deployments in service
(EdgeUsagePattern.nb_deployments_in_parallel (`python -m efootprint.agent_guide EdgeUsagePattern`)) to produce the hourly demand those jobs
impose on the web infrastructure.

## How e-footprint updates a model

> **Gap.** Briefly explain how the reactive core in `abstract_modeling_classes` tracks dependencies
> and validates edits. Changing an input invalidates affected results, and reading them again
> recomputes them. Use the public API and `.explain()` to inspect results. Look at the reactive core
> when a minimal example points to a suspected library bug.

## E-commerce tutorial

> Preview source: the complete, output-free reading in
> [ecommerce.md](../../../efootprint/modeling_examples/introductory/ecommerce.md).
> **Gap.** The authoring source will include its Boavizta API prerequisite in the plot-free reading.

### Model an e-commerce service

A shopper browses a catalogue, adds an item to a cart and checks out. Each action
makes the web application do some work and query a database. We will describe
that work, give it a volume of shoppers, and see how e-footprint turns the two
into infrastructure needs and a carbon footprint.

[Load this scenario in the interface](https://e-footprint.boavizta.org/example/ecommerce/).

We will build the model in layers: hardware, work per request, a shopping
journey, then demand. After inspecting the result, we will try a smaller page
payload and compare it with the original model.

The values are illustrative. Both countries use the same laptop, network and
shopping journey; their electricity mixes differ. Use measurements for your
service when turning this example into an assessment.

#### Read the modeling inputs

An e-footprint object has a name, inputs and links to other objects. Names help
us recognize it later in tables and graphs. We will connect the objects as we
describe the service rather than maintain a separate hardware inventory.

`SourceValue` wraps a numeric input with its unit and provenance. Multiplying by
`u.GB_stored`, for example, makes a quantity of stored data; `u.GB_ram` describes
memory. Keeping units on inputs lets calculations convert compatible quantities
and catches incompatible ones. `SourceObject` wraps inputs such as a provider key
that are not numeric quantities.


```
from efootprint.abstract_modeling_classes.source_objects import SourceObject, SourceValue
from efootprint.builders.hardware.boavizta_cloud_server import BoaviztaCloudServer
from efootprint.constants.units import u
from efootprint.core.hardware.server_base import ServerTypes
from efootprint.core.hardware.storage import Storage
from efootprint.core.usage.job import Job
```


```
from efootprint.builders.timeseries import ExplainableHourlyQuantitiesFromFormInputs
from efootprint.constants.countries import Countries
from efootprint.constants.sources import Sources
from efootprint.core.hardware.device import Device
from efootprint.core.hardware.network import Network
from efootprint.core.system import System
```


```
from efootprint.core.usage.usage_journey import UsageJourney
from efootprint.core.usage.usage_journey_step import UsageJourneyStep
```


```
from efootprint.core.usage.usage_pattern import UsagePattern
from efootprint.comparison.duplication import duplicate_system
from efootprint.core import attribution
from efootprint.core.lifecycle_phases import LifeCyclePhases
from pathlib import Path

# Choose the destination for files you export in the final section.
output_dir = Path("ecommerce_outputs")
include_calculated_values = False
```

#### Model the database

Let's start with the hardware that holds the product data. `Storage` describes
the persistent data, while the server describes the machine running the engine.
Passing `storage=db_storage` connects these objects: it is the storage attached
to this server, rather than a second independent copy.

`Storage.from_defaults` fills unspecified inputs with defaults and lets us
override the starting amount of data. `BoaviztaCloudServer.from_defaults` also
uses a provider and instance type to obtain a reference hardware profile. Here
that profile is a sizing proxy for an on-premise database. `on_premise()` keeps
its provisioned capacity available throughout the modeled period.

The engine's background RAM and CPU needs are separate from the work of queries.
Idle power defaults to zero in this example; replace that assumption with a
measurement when accounting for idle electricity. Storage accounts for its own
hardware and energy, so those volumes should not be counted again on the server.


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
```

##### Describe query work

A `Job` describes one execution of an operation and links it to the server doing
the work. Duration says how long its CPU and RAM are occupied. Data transferred
is the network payload; data stored is the net addition to persistent data.

Keep reads, cart writes and order writes as separate jobs so their different
resource needs and data growth remain visible. At this stage we describe the
cost of one operation. The journey and demand will tell us how often it happens.


```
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

#### Model the web application

Now we can describe the application tier with the same building blocks: storage,
a server, and jobs. The important change is `ServerTypes.autoscaling()`. Its
instance count follows demand in whole instances, whereas our database remains
provisioned for the period.

We are still describing what the service needs, without giving it any traffic.
The usage patterns later in the tutorial will provide the demand used for sizing.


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
```

##### Describe web requests

Use the same `Job` structure for application requests. Each job below describes
the web server's part of an action; its database query remains a separate job.
For example, the catalogue response payload is an application input we can later
change to explore a design alternative.


```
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

#### Connect web and database jobs

We have described individual operations. To represent what happens when someone
uses the service, put the relevant jobs into a `UsageJourneyStep`.

Browsing the catalogue triggers both `serve_catalog` and `read_catalog`, so they
belong to the same step. The other steps pair a web request with its database
write in the same way. Passing the existing job objects connects their work;
there is no need to recreate the database server or a separate database journey.


```
browse_step = UsageJourneyStep.from_defaults(
    "Browse the catalog", jobs=[serve_catalog, read_catalog])
cart_step = UsageJourneyStep.from_defaults(
    "Add an item to the cart", jobs=[update_cart, write_cart])
checkout_step = UsageJourneyStep.from_defaults(
    "Check out", jobs=[submit_order, write_order])
```

##### Assemble the shopping journey

A `UsageJourney` groups these steps into one visit. With this list, each step
occurs once per journey. We can reuse that journey for different populations
without recreating its jobs or hardware.


```
journey = UsageJourney("Shopping journey", uj_steps=[browse_step, cart_step, checkout_step])
```

#### Geographic demand

A journey describes one visit. A `UsagePattern` adds who makes that visit, which
device and network they use, where they are, and how often the visit happens.
This is the link between a business input such as visits per year and the
technical work we have just described.

First, define a demand projection. `ExplainableHourlyQuantitiesFromFormInputs`
turns its starting volume and growth assumptions into hourly occurrences. The
volume counts complete shopping journeys, rather than individual steps or queries.
We will use this projection separately for each country.

This generated profile smooths out shopping-hour, weekend and seasonal peaks,
which limits what it tells us about peak capacity. Custom hourly timeseries can
represent those variations; edit them in Python and re-export, since the
interface cannot manually edit their values.


```
shopper_volume = {
    "start_date": "2025-01-01",
    "modeling_duration_value": 3,
    "modeling_duration_unit": "year",
    "initial_volume": 1800000,
    "initial_volume_timespan": "year",
    "net_growth_rate_in_percentage": 8,
    "net_growth_rate_timespan": "year",
}
```

##### Give the journey a population

`Device.laptop()` and `Network.wifi_network()` choose predefined archetypes for
the shopper's device and connection. We then create a `UsagePattern` for each
country, linking the same journey and hardware to a location and demand profile.

Demand is per pattern: reusing `shopper_volume` for two countries gives each of
them that volume. Their server jobs still point to the same shared infrastructure.
The `source` argument records where the projection came from; here it is user input.


```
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
```

##### Connect the model with System

Pass the usage patterns to `System`. Their links lead to the journey, jobs,
servers and storage, so the system can discover the infrastructure they use.
Our model now connects how people use the service to the work and hardware
needed to support them.


```
system = System("E-commerce web and database system", [france_shoppers, us_shoppers], edge_usage_patterns=[])
```

#### Inspect numerical results

We can now read calculated attributes from `system`. These are derived from the
linked inputs: there is no separate calculation to write for every server, job
or usage pattern. Reading a result computes what it needs; changing an input
updates the dependent results when they are read again.

`total_footprint` contains hourly emissions. Its `.sum()` gives a total over the
modeled period, and `.display_quantity` presents the result with a suitable unit.
The manufacturing and use totals separate the two lifecycle phases.

The loop then asks `attributed_footprint` for each country's share. It adds both
phases before summing over time. That lets us compare the two usage patterns
while still sharing the same application and database infrastructure.


```
print("Period total:", system.total_footprint.sum().display_quantity)
print("Manufacturing:", sum(system.total_manufacturing_footprint_sum_over_period.values()).display_quantity)
print("Use-phase electricity:", sum(system.total_use_footprint_sum_over_period.values()).display_quantity)
for shoppers in (france_shoppers, us_shoppers):
    attributed = sum(
        (attribution.attributed_footprint(shoppers, phase) for phase in LifeCyclePhases)
    )
    print(shoppers.name, attributed.sum().display_quantity)
```

#### Follow a calculation

A result can be traced back to the inputs that produced it. Call `.explain()` on
`web_server.power` to inspect its calculation and sources. Here the power estimate
comes from the Boavizta hardware profile, so that profile is an assumption to
check if server electricity is important in the result.


```
print(web_server.power.explain())
```

#### Compare a smaller catalogue page

Let's test a change while keeping the original model available for comparison.
`duplicate_system` copies the model and preserves the IDs of corresponding
objects. The copied system gets its own ID, allowing the interface to match
objects across the two scenarios.

Find the catalogue job inside the copy by its retained ID, then change that
job's payload. Editing `serve_catalog` itself would change the original model.
The next reads of the two totals use their respective inputs automatically.

This comparison holds demand and the rest of the service constant. Interpret
the difference as the effect of this intervention under the model's assumptions.


```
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

#### Export to the interface

You can continue exploring the model in the
[e-footprint interface](https://e-footprint.boavizta.org/). Set `output_dir` near
the start, then use `system_to_json` to write the original model. `systems_to_json`
writes the comparison: the first system is the reference and the second is the
smaller-page variant.

The single-model file contains inputs only by default. These are enough to load
the model and calculate results. Set `include_calculated_values = True` to also
save complete calculated snapshots of both models. Otherwise, comparison files
include the calculated results already available on each model.

Open the single-model file to inspect or edit one scenario, or the comparison
file to examine the change side by side.


```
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

## Further reading and examples

The default guide will list the titles and commands from the catalogue. For hardware fleets, start
with the Industrial IoT tutorial. For a component-built gateway or sealed appliance, open the edge
hardware guide.

| Tutorial or how-to guide | Lookup argument |
|---|---|
| Model an e-commerce service | `ecommerce` |
| Industrial IoT fleet | `iot_industrial` |
| How to model a database | `database_modeling` |
| How to model server-to-server interaction | `server_to_server_interaction` |
| How to model a machine learning workflow | `machine_learning_workflow` |
| How to model a streaming service | `video_streaming` |
| How to model calls to a hosted language model | `ai_chatbot` |
| How to model generative video | `genai_video` |
| How to model edge hardware | `smart_building` |

For example, run `python -m efootprint.agent_guide smart_building` to print the edge hardware guide.
Use `python -m efootprint.agent_guide examples` for descriptions, class names and installed source
and model paths. Use `python -m efootprint.agent_guide Server` for the class's inputs, defaults,
pitfalls, computed attributes and related example readings.

## Reporting a suspected bug

> **Gap.** The GitHub bug-report template will supply a checklist covering the installed version,
> a minimal runnable script, expected and actual behavior, and an explanation grounded in evidence.
> The installed guide will include that checklist.
