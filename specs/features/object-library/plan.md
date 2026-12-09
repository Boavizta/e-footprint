# Object library — plan

An object library is a plain Python object beside the models, saved to a document shaped like a system
document. Copies in and out reuse the save and the load.

## #library

An `ObjectLibrary` keeps servers and edge devices as entries, by name: `add` stores a copy, `make` gives a new
copy, `entries` lists names and classes.

The entries stay private, so a copy is the only way in and out: that is what keeps them independent. The
library is no modeling object: it belongs to no model and has no footprint.

Confirmed: **`entries` gives each entry's name with its class name, and `make` is the only way to an entry's values.**

Changed: **`add` also refuses a server or edge device of a class no saved document holds, with the same `TypeError`.** The approved clause refused only what is neither a server nor an edge device. `BoaviztaServerFromConfig` is a server, yet not among the classes a document can hold: its copy loaded nothing and failed with an opaque `KeyError`. One test is added for it. Registering that class is left outside this plan. → test "a class no document can hold"; commit 5d16d157

Changed: **The error of a server put in two models points at `ObjectLibrary` too.** It named `duplicate_system` alone, although one server reused in two models is the library's case. One clause is added to the message, in `efootprint/core/system.py`, a file no place of the plan names: a string, no import. No test holds the new clause. → code efootprint/core/system.py; commit b6c131ed

To confirm: **`entries` lists the entries in name order.** The plan said no order. A library document stores its entries by class, so the order they were added in was lost on a load: three entries came back in another order. Name order is the same before a save and after its load, and the round-trip test now asserts it. The alternative: keep insertion order in memory, and say that a load gives class order. → commit edf3e0b7

Changed: **`make` takes an optional `name`, the entry's by default.** Every server made from one entry had the entry's name, and a name set afterwards left an id drawn from the old one. The name enters the copied document before `with_fresh_ids` draws ids. Parts keep their entry names: no rule names a part after its owner. The how-to names its two servers; its pages are regenerated. One test is added. → test "under a name of its own"; commit 0a8412ec

## #entry-copy

A copy is a save and a load in memory of the object and its parts, inputs only, each object under a fresh id.

The save and the load already copy every value with its source, confidence and comment. The writer stops at
inputs: the save's writer follows dict links, copying an edge device with its groups.
Fresh ids let two servers made from one entry share a model; they are rewritten in the document, since an
object's hash is its id.

Changed: **The fresh-id formula becomes `ModelingObject.fresh_id`, used by `with_fresh_ids` and by `assign_fresh_system_id` of the comparison.** The approved plan wrote the formula inside `with_fresh_ids`, where it repeated the one `duplicate_system` already had. One helper now serves both, in two files no place of the plan names: `modeling_object.py` and `comparison/duplication.py`. No id changes: an object built with a name keeps the id it had. → commit 1021119c

Note: **`with_sources_block` of `system_to_json.py` adds the Sources block to a stamped document, for both writers.** The interface's `ModelWeb.to_json` spells the same filter by hand, and can call it instead.

## #library-file

A library file is a system document without System, inputs only. `load_object_library` upgrades it through the
system upgrade handlers and keeps each server and edge device as an entry.

An entry has no usage, so its computed values mean nothing: an inputs-only document leaves no saved value to
trust or keep as a baseline. Its blocks are those of system files, so one handler chain upgrades both: a chain
of its own would repeat each hardware migration and fail silently where one was forgotten.

Confirmed: **Library documents go through the system upgrade handlers, and from now on a handler skips any class block, System included, that a document lacks.**

To confirm: **`load_object_library` keeps the objects it built as the entries, so a library file is unchanged by a load and a save.** The approved clause gave each loaded object to `ObjectLibrary.__init__`, which copied it again under fresh ids: every id of a file changed at each load and save. Nobody else holds what a load built, so entries stay independent; `add` and `make` still copy. Entries are written in name order. The alternative: copy on load too, and ids that change. → commit 97c8c280

Changed: **`load_object_library` refuses a model's file: a document that holds a System.** The approved plan did not say what a system document gives. Since a load keeps what it built, its servers would be entries that are part of the loaded model, which the spec rules out. The error says how a model's hardware enters a library: load the model, then `add`. One test is added. → test "refuses a model's file"; commit 8af14aa8

Note: **The whole workspace dict, passed to `load_object_library` by mistake, gives an empty library in silence.** The loader passes over keys that name no class: a caller passes the `object_library` key's document.

## #workspace-rename

Kind: refactoring

The comparison file becomes the workspace file: `systems_to_json` is renamed `workspace_to_json`, and
`load_systems` keeps its name.

A file that holds a library beside its systems is no longer a comparison, and the interface already calls its
own envelope a workspace. Renamed before the library key so the names are coherent from the start; the feature
does not depend on it. The persistence architecture page follows.

Changed: **Three existing tests of `test_system_to_json.py` take new titles under this piece.** The approved plan gave the rename no test of its own. Each of the three named `systems_to_json` in its title, which the rename makes false: each now names `workspace_to_json`, and asserts what it did before. The check reads a retitled test as one the piece gained. → test "writes the dict it returns"; test "refuses two systems sharing"; test "come back from"; commit d5fbc801

Changed: **The two tutorial sources and their generated pages change under this piece, at no place of the plan.** The approved plan named them in its delivery line alone. The rename reached their `workspace_to_json` calls, in d5fbc801 read in person; 58ef8093 and 3ed25caf then reworded their export sections, as the point to confirm below proposes. `convert` regenerates the pages: nothing in them is written by hand. → code "introductory/"; commit 58ef8093; commit 3ed25caf

To confirm: **Each tutorial says once that `workspace_to_json` writes both systems to one workspace file, which the interface opens as a comparison.** The plan left the tutorials' prose alone: they would call the renamed function and still speak of a comparison file, while the how-to says workspace file. The e-commerce tutorial's two other sentences naming the file's type follow. Filenames, printed labels and "comparison" as the activity stay. The alternative: the prose untouched, and two words for one file across published pages. → commit 58ef8093; commit 3ed25caf

## #workspace-library

`workspace_to_json` takes an optional library and writes it under an object_library key beside models;
`load_object_library` reads it back from there.

The library belongs to no model, so it sits beside the models, never in one: a single-system file carries
none. `load_systems` still gives the systems alone, and the caller loads the key when present. The interface's
workspace envelope is its own; its `object-library-picking` plan should use the same key.

Note: **A workspace file written with a library holds an `object_library` key beside `models`.** Whatever restores a workspace from such a file, the interface's own restore included, reads that key or ignores it: `load_systems` ignores it.

Note: **A workspace file carries one library, a single-system file none.** The interface's `object-library-picking` spec gives each model of a comparison its own library and has a downloaded model carry it: one of the two gives before the key is released.

## #guide

A how-to on reusing hardware across models: add to an `ObjectLibrary`, make from it, save it alone or in a
workspace file. A `HowToGuide` with its own source.

Registered like `attributing_footprint`: a how-to is a task, and its source runs under `tests/test_notebooks.py`, so a change to the library's API
fails it. The agent guide lists every registered how-to, so it reaches agents without a word in
`modeling_from_python.md`, which the guide renders whole for every reader. The e-commerce tutorial keeps its
scope.

Changed: **The guide's generated reading, `how_to/reusing_hardware.md`, is committed beside its source.** The plan named the source and the registry entry alone. `convert` writes the reading from the source, as for every how-to, and the published page is built from it: a file under `efootprint/` that no place of the plan names. Nothing in it is written by hand. → commit a757d217

To confirm: **The guide makes the edge device from the library once and prints its storage; only the server goes into two models.** The approved clause had both made into two models. The server shows the reuse, with a value edited in one model and unchanged in the other; the gateway shows that an entry comes with its parts. The alternative: two edge models built from the gateway too, which matches the clause to the letter and about doubles the page. → commit a757d217; commit fa5ccb39

## #library-narrative

Kind: refactoring

The persistence page's account of library documents becomes the narrative "Hardware is kept in a library and
reused in another model", and the three tests its reference case holds go.

The section tells by hand the steps of a flow the code runs: the rename already had to edit it. Each reason
moves to the step a contributor reads before changing it; the handlers' rule already stands beside them. The
feature does not depend on it; it comes now, so the archive strips no library prose.

Confirmed: **The library's flow is told by a narrative, and the persistence page keeps no prose about libraries.**

Changed: **A refactoring piece joins the plan: the library documents section of the persistence page becomes a narrative.** The approved plan wrote that section by hand. Reviewing the rename's edit of it, the reviewer asked for the port the method proposes for a page that tells a flow, and for the tests the narrative's cases make redundant to go.

## Delivery

- **workspace-rename** (easy) #workspace-rename — First, so the library key lands in a function named for workspaces. A rename through the callers, the tests and the two tutorial sources, then `python -m docs_sources.doc_utils.modeling_examples convert` regenerates the pages built from them.
- **library** #entry-copy #library #library-file #workspace-library — The library and its files: a copy is a save and a load, and both files are those documents. Copying comes first, since `add` and `make` are built on it; saving needs the library, the workspace key its file.
- **guide** #guide — Last, once the API it teaches stands, since its source runs with the suite. The presentations are converted, then the published documentation's command runs: the guide and its nav entry change what it publishes.
- **library-narrative** #library-narrative — Last, once the API it tells and the guide stand. The narrative is written from the library as built, then the page's prose and the tests its cases hold go.
