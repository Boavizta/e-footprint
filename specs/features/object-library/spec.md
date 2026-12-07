# Object library

Let a modeler keep reference servers and edge devices in a library that belongs to no model, save it, and copy its entries into the models they build.

## Problem

A team that models several services describes the same infrastructure each time: its servers, their storage, the devices it deploys. Hardware described for one model stays in that model. A saved file holds one system and only what that system uses, so nothing carries a set of reference hardware from one model to the next, or from one team to another. Reusing a server means rebuilding it by hand from its values, with its sources.

## The change

- An **object library** holds reference hardware as entries: servers and edge devices, of every kind.
- An entry is whole, and holds nothing else: a server comes with its storage, an edge device with its components. It has no job, no service, no group and no usage.
- Hardware enters and leaves a library by copy. Adding an object, even one in use in a model, stores a copy of it. Making an object from an entry gives a new object, ready to be used in a model like one built by hand. What a library holds is never part of a model.
- An entry keeps what the modeler said of each value: its source, its confidence and its comment.
- A library is saved to a file of its own and loaded back.
- A workspace file, which holds systems side by side, can carry a library beside them. Loading the file gives back both.

## Behavioral requirements

- **independent-copies** An entry, the object it was added from and each object made from it share nothing, down to the hardware they are built from: changing one changes none of the others.
- **distinct-names** Two entries of a library never share a name: adding an object under a name already taken is refused, and the library is unchanged.
- **survives-upgrades** A library saved by an earlier version of e-footprint loads in a later one, alone or within a workspace file, upgraded as a system file is.

## Not doing

- Countries, networks and end-user devices as entries. They come with editable references, a later feature.
- A library shipped with e-footprint.
- An entry that stays linked to the objects made from it, so that changing it changes them.
- A storage alone or an edge component alone as an entry. Parked in `specs/backlog/object-library-lone-parts/`.
- Edge device groups, services and jobs as entries.
- Loading a library and picking from it in the interface: `object-library-picking`, in e-footprint-interface. Managing a library there comes after.
