# Interface example catalogue release gate

Deliver the companion change in e-footprint-interface before releasing an interface build against
the library version that packages the AI chatbot and GenAI marketing video. Until the companion
change lands, the picker can list both the interface copies and the packaged versions.

Verify that the six existing cards appear once each, in their existing order, with their names,
descriptions, icons and concept chips. Every card loads its model from the library. The Industrial
IoT card opens the tutorial model of 15 sites with 50 sensors per site. The AI chatbot and GenAI
marketing video cards link to their guides. Remove the interface's local model files and scripts
once the picker uses the packaged catalogue.

With a library version that also packages Smart building, verify it appears once with the how-to
examples, bringing the picker to seven cards. Check that the card opens the edge hardware guide and
that loading the example opens the packaged model of 40 buildings.

Read the original gate with `git show 81a97010:specs/features/library-owned-examples/gates.md`.
Read the Smart building gate with `git show 869249be:specs/features/edge-hardware-guide/gates.md`.
