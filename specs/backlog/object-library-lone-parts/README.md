# Object library: a storage or an edge component as an entry of its own

**Status:** parked. Left out of `object-library` when its scope was fixed (2026-12-07).

**Origin:** the spec of `object-library` (`git show 4aed2e69:specs/features/object-library/spec.md`), whose entries are whole servers
and whole edge devices.

## Problem

A team's reference storage, or a reference edge component, is reusable across several servers or devices. The
object library holds it only inside a whole server or a whole edge device, so it cannot be kept, saved or picked
alone.

## Why parked

The interface creates a storage only inside a server, and a component only inside an edge device. Picking a lone
part there means replacing or adding in place inside a nested form, where picking a whole server or device creates
one object at once. The first version keeps the single interaction.

## Questions before promoting it

- In the interface, does a storage entry replace the storage of a server that exists, and does a component entry
  join an edge device built from components? What happens to what the replaced storage held?
- Is the need met well enough by a whole server or device entry that the modeler then edits?
