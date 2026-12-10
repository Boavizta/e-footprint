# BoaviztaServerFromConfig outside the class registry

**Status:** parked, waiting for a decision: register the class or retire it.

**Origin:** found while delivering the object library. The review that found it is in that feature's gates file,
§ "Found on the way": `git show 4aed2e69:specs/features/object-library/gates.md`.

## Problem

`BoaviztaServerFromConfig` (`efootprint/builders/hardware/boavizta_server_from_config.py`) is a public server class
that `efootprint/all_classes_in_order.py` does not list. A saved document holds only the registered classes, so a
system that uses it saves a file that loads nothing back. `ObjectLibrary.add` refuses it for the same reason, with an
error that names the registry. It was like this before the object library.

## Choices

- **Register it**: add it to `ALL_EFOOTPRINT_CLASSES` and to whatever lists the registry feeds (constitution §2.5),
  check its JSON round-trip, and add a schema upgrade handler if the registry change reaches the schema.
- **Retire it**: remove the class and its callers, if `BoaviztaCloudServer` and the other server builders cover the
  same need.

What to read first: who builds one today (the interface included), and whether a config-built server differs from
a `BoaviztaCloudServer` in anything a model keeps.
