# Edge hardware guide

A how-to guide shows how to model edge hardware that the computer builder does not fit: a device
assembled from its components, and a sealed appliance. With it, every class of edge modeling is
shown in a worked model of the library.

## Problem

The Industrial IoT tutorial teaches edge modeling with one kind of hardware: a computer described
by its CPU, RAM and storage, which the library's builder assembles. The documentation names two
other ways to describe a deployed unit and shows neither. A device can be assembled by hand from
its components, including one described only by its overall load, with an activity given per
component. A sealed appliance can be described by a single power curve and a workload over the
week.

Eleven classes serve these two ways, and no worked model builds any of them. Their reference pages
take their values from a small model written only for the reference, with no context and no guide
to link to. Someone modeling a gateway, a camera or a thermostat does not learn which of the three
ways fits, or how to describe the hardware's activity once chosen. A coding agent looking up these
classes finds no example to start from. The agent guide will list the examples that build each
class, and it can only point at scenarios that exist.

## The change

**A how-to scenario of the library models a smart building**, as the other how-to scenarios are
built: a guided source that explains each object as it creates it, a how-to page of the
documentation site with the results of its run, and a reading and a model file in the package.

- A gateway is assembled from its components: CPU, RAM, storage, and a radio module described by
  its overall load. Its activity is given per component, including the logs it writes to local
  storage.
- Thermostats and cameras are sealed appliances, each described by a power curve and a weekly
  workload.
- Devices are grouped by floor and floors by building, and buildings are deployed over time.

The guide opens with the choice: when the computer builder fits, when a device is assembled by
hand, and when the hardware is a sealed appliance. It then builds the last two. What the Industrial
IoT tutorial already teaches, it links to rather than repeats.

The guide is listed with the other how-to guides on the documentation site, and the edge hardware
explanation page points at it for each of the ways it describes. The Industrial IoT tutorial points
at it where it describes its sensor with the computer builder, for hardware the builder does not
fit. The scenario appears in the interface's example picker with the other how-to examples.

The reference pages of the eleven classes take their example from this scenario and link to its
guide. No class's reference is then built from a model written only for the reference.

## Behavioral requirements

- **every-class-in-a-scenario** Every concrete modeling class of the library is built by a
  packaged scenario, and its reference page takes its example from one.

## Not doing

- A cloud side. The Industrial IoT tutorial teaches how an edge fleet calls server jobs, and this
  scenario has none.
- A change of what the Industrial IoT tutorial models. It keeps teaching the computer builder and
  only gains its pointer to the guide.
- A second guide on the same scenario. The choice between the three ways is the lesson, so it stays
  on one page.
- A tutorial. The two tutorials stay the complete lessons, with a comparison and an export.
- An icon or concept chips in the interface's picker. Its how-to cards have none.
- Sourced values for the building's hardware. As in the tutorials, the assumptions are illustrative
  and said so.
