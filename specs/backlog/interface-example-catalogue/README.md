# Interface example catalogue release gate

Deliver the companion change in e-footprint-interface before releasing an interface build against
the library version that packages the AI chatbot and GenAI marketing video. Until the companion
change lands, the picker can list both the interface copies and the packaged versions.

Verify that the picker shows six cards, each once, in their existing order, with their names,
descriptions, icons and concept chips. Every card loads its model from the library. The Industrial
IoT card opens the tutorial model of 15 sites with 50 sensors per site. The AI chatbot and GenAI
marketing video cards link to their guides. Remove the interface's local model files and scripts
once the picker uses the packaged catalogue.

Read the original gate with `git show 81a97010:specs/features/library-owned-examples/gates.md`.
