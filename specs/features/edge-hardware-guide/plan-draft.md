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
