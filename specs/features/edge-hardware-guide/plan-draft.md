# Edge hardware guide — decisions for the plan

- The scenario is a how-to example: registered in `HOW_TO_EXAMPLES` and `HOW_TO_GUIDES` of
  `efootprint/modeling_examples/how_to/registry.py`, with its authoring source under `_authoring/`,
  its reading and its JSON, as `machine_learning_workflow` and `video_streaming` are.
- The eleven classes it must build: `EdgeDevice`, `EdgeCPUComponent`, `EdgeRAMComponent`,
  `EdgeWorkloadComponent`, `RecurrentEdgeDeviceNeed`, `RecurrentEdgeComponentNeed`,
  `RecurrentEdgeStorageNeed`, `EdgeAppliance`, `EdgeApplianceComponent`, `RecurrentEdgeWorkload`,
  `RecurrentEdgeWorkloadNeed`. Checked on 2026-12-02 against the top-level keys of every packaged
  JSON plus the interface's chatbot and video files: these are the only concrete classes no
  scenario builds once library-owned-examples lands.
- The gateway is a hand-built `EdgeDevice` with `EdgeCPUComponent`, `EdgeRAMComponent`,
  `EdgeStorage` and an `EdgeWorkloadComponent` for the radio module; thermostats and cameras are
  `EdgeAppliance`s with `RecurrentEdgeWorkload`; groups nest two levels (building → floor →
  devices) through `EdgeDeviceGroup`.
- The scenario's inputs, illustrative and agreed with the user. Office hours are weekdays
  7:00–19:00; recurrent inputs use `ExplainableRecurrentQuantitiesFromWeeklyPattern` or
  `ExplainableRecurrentQuantitiesFromConstant`, deployment starts
  `ExplainableHourlyQuantitiesFromFormInputs`, so the interface can edit them all.
  - Deployment: 20 office buildings a year for 2 years from 2026-01-01, 8 years in service each,
    in Germany, on `Network.wifi_network()`. A building is 1 gateway and 6 floors; a floor is 10
    thermostats and 4 cameras: 40 gateways, 2,400 thermostats, 960 cameras.
  - Every lifespan is 8 years, equal to the usage span, so the partial-allocation pitfall stays out.
  - Gateway structure 15 kg. CPU 10 kg, 8 W max, 2 W idle, 2 cores, 0.2 core base consumption.
    RAM 8 kg, 3 W max, 1 W idle, 4 GB, 1 GB base consumption. SSD from `EdgeStorage.ssd` with its
    default carbon per capacity, 256 GB, 16 GB base need. Radio module 5 kg, 4 W max, 1 W idle.
  - "Run building automation": CPU 1.2 cores in office hours, 0.3 otherwise; RAM 2 GB constant;
    radio 0.6 concurrent in office hours, 0.2 otherwise. "Keep event logs": 2 MB stored per hour,
    about 156 GB of the 256 GB after 8 years.
  - Thermostat 3 kg, 1.5 W max, 0.5 W idle, workload 0.4 in office hours, 0.1 otherwise. Camera
    12 kg, 7 W max, 4 W idle, workload 0.5 by day and 1 from 20:00 to 7:00 (infrared lighting).
  - A prototype of these inputs gave 215 t CO2e: cameras 11.5 t manufacturing and 143 t use,
    thermostats 7.2 t and 41 t, gateways 3.2 t and 8.7 t. Its SSD is 1.8 t of the gateways'
    manufacturing. The guide's reading of results can rest on both: the many appliances outweigh
    the hand-built gateway, and the SSD dominates the gateway's manufacturing.
  - Kept apart from agent-guidance's edge trial brief (500 building kits a year, a 4-core, 8 GB
    gateway, 40 wired sensors, cloud uploads), so a rerun of that trial measures guidance, not
    copying: change none of these inputs towards it.
- With the scenario registered, `_supplementary_examples()` in `docs_sources/doc_utils/docs_case.py`
  has nothing left (library-owned-examples removes its API half): it goes. `build_documentation_examples`,
  which then reads the catalogue alone, moves into `generate_object_reference.py`, its only caller,
  and `docs_case.py` is deleted. `tests/test_documentation_generation.py` imports it from there.
- `ai_skills/ai_base_prompt_web_chat.md` keeps its link to `docs_case.py`: agent-guidance, which
  follows this feature, deletes the prompt (#retire-chat-kit).
- `docs_sources/mkdocs_sourcefiles/hardware_edge_index.md` links the guide through a `{doc:...}`
  placeholder, which needs the guide's entry in `DOC_TOPICS`
  (`docs_sources/doc_utils/doc_topic_registry.py`; agent-guidance moves that registry into the
  package).
- No pointer to the guide in the classes' `disambiguation` metadata: agent-guidance's examples-by-class
  lookup (its plan § "Examples by class") finds the guide from the class.
- The guide is added to the "How-to guides" nav of `mkdocs.yml`.
- The tutorial's pointer is one sentence in the "One site contains fifty sensors" section of
  `efootprint/modeling_examples/introductory/_authoring/iot_industrial.py`, where `EdgeComputer` is
  introduced. Its source, reading and notebooks change together through conversion; mark the change
  at its registry entry, not in the source, since every comment of a registered source is published
  (as library-owned-examples' #find-the-guides does for the machine-learning guide).
- The interface needs no change: `build_example_catalog` lists every library how-to example and
  its guides. The interface already supports every class the scenario builds.
- Order: after library-owned-examples, before agent-guidance's plan is revised (its `resume.md`
  says so).
