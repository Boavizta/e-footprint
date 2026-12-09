# Object library — plan

An object library is a plain Python object beside the models, saved to a document shaped like a system
document. Copies in and out reuse the save and the load.

## #library

An `ObjectLibrary` keeps servers and edge devices as entries, by name: `add` stores a copy, `make` gives a new
copy, `entries` lists names and classes.

The entries stay private, so a copy is the only way in and out: that is what keeps them independent. The
library is no modeling object: it belongs to no model and has no footprint.

Confirmed: **`entries` gives each entry's name with its class name, and `make` is the only way to an entry's values.**

Confirmed: **`entries` lists the entries in name order.**

Changed: **Two unit tests of `add` and `make` go: the library narrative's reference case holds them.** The approved plan held the independence of copies, and two servers made from one entry sharing a model, in tests of their own. The case of `#library-narrative` asserts both while telling the flow, and owns `[independent-copies]`. → test "share no object, storages included"; test "have ids of their own"; commit 9ee561d1

## #entry-copy

A copy is a save and a load in memory of the object and its parts, inputs only, each object under a fresh id.

The save and the load already copy every value with its source, confidence and comment. The writer stops at
inputs: the save's writer follows dict links, copying an edge device with its groups.
Fresh ids let two servers made from one entry share a model; they are rewritten in the document, since an
object's hash is its id.

Note: **`with_sources_block` of `system_to_json.py` adds the Sources block to a stamped document, for both writers.** The interface's `ModelWeb.to_json` spells the same filter by hand, and can call it instead.

## #library-file

A library file is a system document without System, inputs only. `load_object_library` upgrades it through the
system upgrade handlers and keeps each server and edge device as an entry.

An entry has no usage, so its computed values mean nothing: an inputs-only document leaves no saved value to
trust or keep as a baseline. Its blocks are those of system files, so one handler chain upgrades both: a chain
of its own would repeat each hardware migration and fail silently where one was forgotten.

Confirmed: **Library documents go through the system upgrade handlers, and from now on a handler skips any class block, System included, that a document lacks.**

Confirmed: **`load_object_library` keeps the objects it built as the entries, so a library file is unchanged by a load and a save.**

Note: **The whole workspace dict, passed to `load_object_library` by mistake, gives an empty library in silence.** The loader passes over keys that name no class: a caller passes the `object_library` key's document.

## #workspace-rename

Kind: refactoring

The comparison file becomes the workspace file: `systems_to_json` is renamed `workspace_to_json`, and
`load_systems` keeps its name.

A file that holds a library beside its systems is no longer a comparison, and the interface already calls its
own envelope a workspace. Renamed before the library key so the names are coherent from the start; the feature
does not depend on it. The persistence architecture page follows.

Confirmed: **Each tutorial says once that `workspace_to_json` writes both systems to one workspace file, which the interface opens as a comparison.**

## #workspace-library

`workspace_to_json` takes an optional library and writes it under an object_library key beside models;
`load_object_library` reads it back from there.

The library belongs to no model, so it sits beside the models, never in one: a single-system file carries
none. `load_systems` still gives the systems alone, and the caller loads the key when present. The interface's
workspace envelope is its own; its `object-library-picking` plan should use the same key.

Note: **A workspace file written with a library holds an `object_library` key beside `models`.** Whatever restores a workspace from such a file, the interface's own restore included, reads that key or ignores it: `load_systems` ignores it.

Note: **A workspace file carries one library, a single-system file none.** The interface's `object-library-picking` spec gives each model of a comparison its own library and has a downloaded model carry it: one of the two gives before the key is released.

Changed: **The unit test of the library key beside the models goes: the library narrative's reference case holds it.** That case writes its library in a workspace file and asserts the key beside the models, and that `load_systems` gives the systems alone. → test "beside models"; commit 9ee561d1

## #guide

A how-to on reusing hardware across models: add to an `ObjectLibrary`, make from it, save it alone or in a
workspace file. A `HowToGuide` with its own source.

Registered like `attributing_footprint`: a how-to is a task, and its source runs under `tests/test_notebooks.py`, so a change to the library's API
fails it. The agent guide lists every registered how-to, so it reaches agents without a word in
`modeling_from_python.md`, which the guide renders whole for every reader. The e-commerce tutorial keeps its
scope.

Confirmed: **The guide makes the edge device from the library once and prints its storage; only the server goes into two models.**

## #library-narrative

Kind: refactoring

The persistence page's account of library documents becomes the narrative "Hardware is kept in a library and
reused in another model", and the three tests its reference case holds go.

The section tells by hand the steps of a flow the code runs: the rename already had to edit it. Each reason
moves to the step a contributor reads before changing it; the handlers' rule already stands beside them. The
feature does not depend on it; it comes now, so the archive strips no library prose.

Confirmed: **The library's flow is told by a narrative, and the persistence page keeps no prose about libraries.**

## Delivery

- **workspace-rename** (easy) #workspace-rename — First, so the library key lands in a function named for workspaces. A rename through the callers, the tests and the two tutorial sources, then `python -m docs_sources.doc_utils.modeling_examples convert` regenerates the pages built from them.
- **library** #entry-copy #library #library-file #workspace-library — The library and its files: a copy is a save and a load, and both files are those documents. Copying comes first, since `add` and `make` are built on it; saving needs the library, the workspace key its file.
- **guide** #guide — Last, once the API it teaches stands, since its source runs with the suite. The presentations are converted, then the published documentation's command runs: the guide and its nav entry change what it publishes.
- **library-narrative** #library-narrative — Last, once the API it tells and the guide stand. The narrative is written from the library as built, then the page's prose and the tests its cases hold go.
