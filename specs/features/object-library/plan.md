# Object library — plan

An object library is a plain Python object beside the models, saved to a document shaped like a system
document. Copies in and out reuse the save and the load.

## #library

An `ObjectLibrary` keeps servers and edge devices as entries, by name: `add` stores a copy, `make` gives a new
copy, `entries` lists names and classes.

The entries stay private, so a copy is the only way in and out: that is what keeps them independent. The
library is no modeling object: it belongs to no model and has no footprint.

To confirm: **`entries` gives each entry's name with its class name, and `make` is the only way to an entry's values.** The alternative exposes the entry objects themselves: the interface could show an entry's values without copying it, but an entry linked into a model by mistake would change with that model.

## #entry-copy

A copy is a save and a load in memory of the object and its parts, inputs only, each object under a fresh id.

The save and the load already copy every value with its source, confidence and comment. The writer stops at
inputs: the save's writer follows dict links, copying an edge device with its groups.
Fresh ids let two servers made from one entry share a model; they are rewritten in the document, since an
object's hash is its id.

## #library-file

A library file is a system document without System, inputs only. `load_object_library` upgrades it through the
system upgrade handlers and keeps each server and edge device as an entry.

An entry has no usage, so its computed values mean nothing: an inputs-only document leaves no saved value to
trust or keep as a baseline. Its blocks are those of system files, so one handler chain upgrades both: a chain
of its own would repeat each hardware migration and fail silently where one was forgotten.

To confirm: **Library documents go through the system upgrade handlers, and from now on a handler skips any class block, System included, that a document lacks.** The handlers from 27 on already do. The alternative is a chain of handlers of the library's own, run on library documents only, written each time a server or edge device input changes format.

## #workspace-rename

Kind: refactoring

The comparison file becomes the workspace file: `systems_to_json` is renamed `workspace_to_json`, and
`load_systems` keeps its name.

A file that holds a library beside its systems is no longer a comparison, and the interface already calls its
own envelope a workspace. Renamed before the library key so the names are coherent from the start; the feature
does not depend on it. The persistence architecture page follows.

## #workspace-library

`workspace_to_json` takes an optional library and writes it under an object_library key beside models;
`load_object_library` reads it back from there.

The library belongs to no model, so it sits beside the models, never in one: a single-system file carries
none. `load_systems` still gives the systems alone, and the caller loads the key when present. The interface's
workspace envelope is its own; its `object-library-picking` plan should use the same key.

## #guide

The Python modeling guide, which the agent guide renders, gets a section on reusing hardware through an object
library.

`modeling_from_python.md` is what a Python modeler and an agent read, through
`python -m efootprint.agent_guide`; the library is Python API with no interface yet. The e-commerce tutorial
keeps its scope.
