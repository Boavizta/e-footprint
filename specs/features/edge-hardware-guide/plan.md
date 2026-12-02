# Edge hardware guide

The smart-building scenario extends the catalogue that drives the website and the interface picker. Its authoring source follows the [example publication narrative](../../comprehension_harness/narratives/a-modeling-scenario-becomes-published-examples.html).

## #smart-building

Package a worked example that assembles a gateway, models two sealed appliances, and compares their footprints across a fleet of office buildings.

The scenario gives each hardware choice an activity and a result the reader can inspect. Matching hardware lifespans to the service span keeps interpretation focused on hardware. The illustrative inputs stay distinct from agent-guidance’s wired-sensor and cloud-upload trial so its rerun can measure what the guidance teaches.

## #find-the-guide

Publish the guide in the how-to navigation and link to it from the edge hardware explanation and the Industrial IoT tutorial.

The explanation helps readers choose a model, and the tutorial reaches readers who have just learned the computer builder. An ordinary Markdown link lets MkDocs check the generated guide destination. The topic registry’s tests expect files in the handwritten source directory.

Changed: **Track the tutorial link in its authoring file.** The approved plan marked the Industrial IoT registry entry. Move the marker to the tutorial source header so the delivery check sees the source edit. The marker stays out of the generated reading and downloads → affects #find-the-guide "One site contains fifty sensors"

## #catalogue-references

Generate the class reference from packaged scenarios alone, using the smart-building guide as the example context for the eleven newly covered classes.

Each reference can now show a deployed model with a guide. Fold the catalogue loop into the reference generator’s existing selector, which also supplies the documented class names. Agent-guidance can revise its overlapping reference and example-discovery plans against the resulting catalogue.

Confirmed: **Point the legacy web-chat prompt at the packaged scenarios when `docs_case.py` is removed.**

Changed: **Track the prompt link in the same commit that removes its target.** The approved plan confirmed the redirect. Mark the existing link in the prompt so the reference migration includes replacing it with a pointer to the packaged scenario sources → affects #catalogue-references "Replace the docs_case.py link"

## Delivery

- **publish-guide** #smart-building #find-the-guide — Publish the guide before adding its backlinks. The installed-catalogue case checks the scenario and guide together. Run the strict documentation build after both pieces. Public picker availability waits for the [interface catalogue release gate](../../backlog/interface-example-catalogue/README.md).
- **switch-class-references** #catalogue-references — The reference links case can check all eleven new origins once the packaged model exists. Switch the selector, remove the supplements, update the prompt link and retitle both reference cases in one commit.
