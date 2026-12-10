# Object library picking — plan

A model's document carries its library under `object_library`: `system_to_json` writes it, `workspace_to_json`
gives it to every model or to each its own, and `load_object_library` reads it back from a model's document.

## #model-document-library

`system_to_json` takes an optional library and writes it into the model's document under `object_library`; a load
of the model passes that key over, so no entry joins the model.

The loader already ignores a key that names no class, so the library stays outside the model with no change to
loading; the planned test holds it against a later loader. The library keeps its own version stamp and upgrades
through its own load. Refused: entries written into the model's class blocks, which the load would build.

Confirmed: **The upgrade handlers keep leaving a model's `object_library` key alone by the comment above them alone: no handler today walks it, and none could meet it before version 27.**

Note: **The archive promotes the rule of the `object_library` key to `specs/architecture/persistence.html`.** Today
only the comment above the upgrade handlers holds it.

Note: **`efootprint/utils/merge_json_systems.py` drops a model's library** with every key that names no class, as its
docstring says. The interface does not call it.

## #workspace-libraries

`workspace_to_json` writes the library it is given into every model's document, or a library or none to each model
from a list; nothing sits beside the models any longer.

A script using one library across a comparison gives it once. Written into each model, it is repeated in the file:
the spec leaves a shared copy out. Refused: a second parameter for per-model libraries.

Confirmed: **`object_library` takes one library, written into every model, or a list holding a library or None for each system, in the systems' order.**

## #library-load

`load_object_library` gives the library under a single-system file's `object_library` key, and refuses with
NotALibraryError, a ValueError, a workspace file and a single-system file that carries none.

A model's library is read from its own document in either file: a workspace file's model is read as
`load_object_library(document["models"][i])`, and no function is added. Refused: a load of every model's library
from a workspace file at once, which would have to merge or list them.

Confirmed: **Both refusals raise NotALibraryError: the workspace file's, and the single-system file's that carries no library.**

Note: **A model's file that carries a library is now read, not refused, and both refusals are `NotALibraryError`.**
The interface's plan, which raises the refusal "of a model's file" again as `FileKindError`
(`model_builder/application/use_cases/object_library.py`), rests on the earlier behaviour.

## #guide

The how-to on reusing hardware ends by writing a model with its library and a workspace whose every model carries
it, each read back from a model's document.

The guide teaches the shape the interface reads and writes. It runs with the suite and is published, so it is
written once the API it shows stands.

## Delivery

- **library-in-its-model** #library-load #model-document-library #workspace-libraries #guide — #library-load first, its tests building a model's document by hand. The other three make one commit: the narrative case and the guide read the workspace's library from beside the models, so none holds alone.
