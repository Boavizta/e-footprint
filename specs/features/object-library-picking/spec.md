# Pick from an object library: the library inside its model

The library's part of `object-library-picking`, a feature driven by [e-footprint-interface's spec](../../../../e-footprint-interface/specs/features/object-library-picking/spec.md): a library travels inside the model it serves, so that a file moves between a script and the interface with its libraries.

## Problem

A workspace file carries one library beside its systems, and a single-system file carries none. In the interface, a library belongs to a model: each model of a comparison has its own, and a downloaded model carries it. A file the interface writes holds its libraries where a script does not look for them, and a script's file opened in the interface would lose its library. The format is not released yet.

## The change

- A system's document can carry a library: a single-system file holds its model's library, and a workspace file holds one in each model that has one. Nothing sits beside the models any longer.
- A library given once for a whole workspace file is written into every model, so a script that uses one library across a comparison never copies it by hand. Models can also be given different libraries, or none.
- A model's library is read back from that model's document, in a single-system file and in a workspace file alike.
- A library load takes the library a single-system file carries.
- The how-to on reusing hardware across models teaches where a library sits and how to read it back.

## Behavioral requirements

- **library-outside-the-model** Loading a model from a document that carries a library builds none of the library's entries into the model.
- **model-file-gives-its-library** Loading a library from a single-system file gives the library the file carries. A file that carries none is refused, saying so, and the error still points to `load_system` and `ObjectLibrary.add` for making entries of a model's hardware.
- **workspace-files-refused** Loading a library from a workspace file is refused, with an error a caller tells apart from a damaged file: it says the file holds several models, not a library. Today a workspace file gives an empty library in silence.

## Not doing

- A library stored once for several models of a workspace file.
- Reading a library from beside the models: that format was never released.
