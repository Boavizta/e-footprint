# Object library picking — plan

A model's document carries its library under `object_library`: `system_to_json` writes it, `workspace_to_json`
gives it to every model or to each its own, and `load_object_library` reads it back from a model's document.

## #model-document-library

`system_to_json` takes an optional library and writes it into the model's document under `object_library`; a load
of the model passes that key over, so no entry joins the model.

The loader already ignores a key that names no class, so the library stays outside the model with no change to
loading; the planned test holds it against a later loader. The library keeps its own version stamp and upgrades
through its own load. Refused: entries written into the model's class blocks, which the load would build.

## #workspace-libraries

`workspace_to_json` writes the library it is given into every model's document, or a library or none to each model
from a list; nothing sits beside the models any longer.

A script using one library across a comparison gives it once. Written into each model, it is repeated in the file:
the spec leaves a shared copy out. Refused: a second parameter for per-model libraries.

To confirm: **`object_library` takes one library, written into every model, or a list holding a library or None for each system, in the systems' order.** The alternative is a dict from each system to its library: it names the systems again, and a model left out has none.

## #library-load

`load_object_library` gives the library under a single-system file's `object_library` key, and refuses with
NotALibraryError, a ValueError, a workspace file and a single-system file that carries none.

A model's library is read from its own document in either file: a workspace file's model is read as
`load_object_library(document["models"][i])`, and no function is added. Refused: a load of every model's library
from a workspace file at once, which would have to merge or list them.

To confirm: **Both refusals raise NotALibraryError: the workspace file's, and the single-system file's that carries no library.** The spec asks an error of its own kind for the workspace file alone. A plain ValueError for the other would leave the interface unable to tell a model's file without a library from a damaged file, where its spec says where each belongs.

## #guide

The how-to on reusing hardware ends by writing a model with its library and a workspace whose every model carries
it, each read back from a model's document.

The guide teaches the shape the interface reads and writes. It runs with the suite and is published, so it is
written once the API it shows stands.
