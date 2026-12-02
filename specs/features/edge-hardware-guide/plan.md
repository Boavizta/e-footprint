# Edge hardware guide

The smart-building scenario extends the catalogue that drives the website and the interface picker. Its authoring source follows the [example publication narrative](../../comprehension_harness/narratives/a-modeling-scenario-becomes-published-examples.html).

## #smart-building

Package a worked example that assembles a gateway, models two sealed appliances, and compares their footprints across a fleet of office buildings.

The scenario gives each hardware choice an activity and a result the reader can inspect. Matching hardware lifespans to the service span keeps interpretation focused on hardware. The illustrative inputs stay distinct from agent-guidance’s wired-sensor and cloud-upload trial so its rerun can measure what the guidance teaches.

## #find-the-guide

Publish the guide in the how-to navigation and link to it from the edge hardware explanation and the Industrial IoT tutorial.

The explanation helps readers choose a model, and the tutorial reaches readers who have just learned the computer builder. An ordinary Markdown link lets MkDocs check the generated guide destination. The topic registry’s tests expect files in the handwritten source directory.

## #catalogue-references

Generate the class reference from packaged scenarios alone, using the smart-building guide as the example context for the eleven newly covered classes.

Each reference can now show a deployed model with a guide. Fold the catalogue loop into the reference generator’s existing selector, which also supplies the documented class names. Agent-guidance can revise its overlapping reference and example-discovery plans against the resulting catalogue.

To confirm: **Point the legacy web-chat prompt at the packaged scenarios when `docs_case.py` is removed.** The draft kept the old link until agent-guidance retires the prompt. Updating it in the removal commit keeps the prompt usable if this feature ships first.
