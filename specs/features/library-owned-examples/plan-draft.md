# Library-owned examples — decisions held before planning

- The two scenarios join the library's how-to catalogue, not the introductory one: each gets a
  how-to example and a how-to guide, authored as the delivered how-to sources are.
- Their ids stay `ai_chatbot` and `genai_video`: the interface's example deep links are by id.
- The interface's sources to port are `scripts/intro_example_scenarios/ai_chatbot.py` and
  `genai_video.py`. Their code comments become the guides' prose; a `comment=` carried by a value
  is part of the model and stays.
- The feature changes both repositories: the spec is here, and the interface holds its own plan
  under the same feature name, pointing at the library pieces it relies on.
- The interface keeps display metadata for each card (name, description, icon, concept chips), as
  it does for e-commerce today, and takes the model file from the library.
- In the interface, `scripts/build_intro_examples.py`, `scripts/intro_example_scenarios/` and the
  three local model files go. `scripts/intro_example_scenarios/ecommerce.py` is already stale: it
  imports a `build_system` the library's e-commerce source no longer defines.
- The roadmap's handoff "Industrial IoT starter in the interface" is this feature's.
- Agent guidance resumes after this feature lands; its repeat trial on the generative-AI brief
  relies on the chatbot scenario being in the package.
