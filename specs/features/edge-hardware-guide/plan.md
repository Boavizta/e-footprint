# Edge hardware guide

The smart-building scenario extends the catalogue that drives the website and the interface picker. Its authoring source follows the [example publication narrative](../../comprehension_harness/narratives/a-modeling-scenario-becomes-published-examples.html).

## #smart-building

Package a worked example that assembles a gateway, models two sealed appliances, and compares their footprints across a fleet of office buildings.

The scenario gives each hardware choice an activity and a result the reader can inspect. Matching hardware lifespans to the service span keeps interpretation focused on hardware. The illustrative inputs stay distinct from agent-guidance’s wired-sensor and cloud-upload trial so its rerun can measure what the guidance teaches.

Changed: **Commit the generated reading and model as package files.** The registry place specified both assets. Their generated Markdown and inputs-only JSON must also be tracked so an installed wheel can read and load the scenario → code smart_building.md; code smart_building.json; commit 3db089ce; commit 64618d3d

## #find-the-guide

Publish the guide in the how-to navigation and link to it from the edge hardware explanation and the Industrial IoT tutorial.

The explanation helps readers choose a model, and the tutorial reaches readers who have just learned the computer builder. An ordinary Markdown link lets MkDocs check the generated guide destination. The topic registry’s tests expect files in the handwritten source directory.

Changed: **Regenerate the tutorial reading in the package.** The approved backlink belongs in the IoT authoring source and its converted outputs. The packaged Markdown reading also contains that backlink, so it is regenerated alongside the downloads → code iot_industrial.md; commit cf4befcd

## #catalogue-references

Generate the class reference from packaged scenarios alone, using the smart-building guide as the example context for the eleven newly covered classes.

Each reference can now show a deployed model with a guide. Fold the catalogue loop into the reference generator’s existing selector, which also supplies the documented class names. Agent-guidance can revise its overlapping reference and example-discovery plans against the resulting catalogue.

Confirmed: **Point the legacy web-chat prompt at the packaged scenarios when `docs_case.py` is removed.**

Note: **The guide already supplies a reference example.** With the guide installed, the existing selector gives `EdgeWorkloadComponent` a packaged origin. The old reference test expects no origin. Its planned replacement lets the full suite verify both lots together.

Note: **Agent-guidance now starts from packaged scenarios.** Deleting `docs_case.py` removes the planned place for porting that script. Revisit the canonical example and reference selection when resuming agent-guidance. Its remaining reference selector annotation still describes the former source.

## Delivery

- **publish-guide** #smart-building #find-the-guide — Build and link the guide, then run strict MkDocs. The full suite waits for the reference test update in switch-class-references. Public picker availability follows the [interface catalogue release gate](../../backlog/interface-example-catalogue/README.md).
- **switch-class-references** #catalogue-references — The reference links case can check all eleven new origins once the packaged model exists. Switch the selector, remove the supplements, update the prompt link and retitle both reference cases in one commit.
