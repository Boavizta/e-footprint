# e-footprint model

A toolkit for exhaustively modeling the environmental impact of digital services.

The current perimeter is the carbon footprint associated with the manufacturing and usage of servers, storage, network (usage only) and end-user devices necessary for the existence of a web digital service. It is also now possible to model the production of edge devices (like video game consoles, smartphones, servers, etc.) and describe the unitary usage by device over its usage phase, to get the environmental footprint of the deployed fleet. Edge devices support hierarchical grouping via `EdgeDeviceGroup` with per-component unit multiplicity (`nb_of_units`), enabling complex fleet structures with nested device and sub-group counts.

Other environmental impacts (water, rare earth metals, etc.) will be added soon through an integration with the [Boavizta API](https://github.com/Boavizta/boaviztapi), and the lifecycle phases of device transportation and end of life are currently considered negligible.

# Getting started

## Python support policy

e-footprint requires **Python >= 3.12**, with no cap on 3.x minor versions: it follows a rolling window
where "supported" means the latest Python minor versions for which every compiled dependency ships wheels.
Today that's **3.12 and 3.13**; the next minor is added once its wheels land. The `<4.0` bound in
`requires-python` is a major-series guard, not a ceiling on the rolling window.

## Installation

Check out [INSTALL.md](https://github.com/Boavizta/e-footprint/blob/main/INSTALL.md).

## Modeling with an AI agent

Paste these two lines into your coding agent.

```text
Install efootprint with `pip install efootprint`.
Before modeling, run `python -m efootprint.agent_guide` and follow its guidance.
```

The guide includes the modeling method, a complete example and export instructions. Run
`python -m efootprint.agent_guide examples` for packaged scenarios, or pass a class name or topic
such as `Server` or `modeling_with_ai` for a focused reference.

## Documentation

Here is the link to the [e-footprint documentation](https://boavizta.github.io/e-footprint/). There you will find a description of all the e-footprint objects, their parameters, the relationship between the objects and the calculated attributes and their graphs.

## Graphical interface

You can explore the model’s [graphical interface](https://e-footprint.boavizta.org/), which is also open source and found in the [Boavizta e-footprint interface repository](https://github.com/Boavizta/e-footprint-interface). Please send an email to e-footprint’s main maintainer, [Vincent Villet](mailto:vincent.villet@publicissapient.com) if you wish to give feedback !

## Modeling examples

Checkout our open source [e-footprint modeling use cases](https://github.com/publicissapient-france/e-footprint-modelings).

## Tutorial

    pip install "efootprint[viz]"

`pip install efootprint` alone installs the bare core: modeling, computation and JSON import / export. Optional dependency groups add the rest:

- `efootprint[viz]`: plots, Sankey diagrams, object relationship and calculation graphs (matplotlib, plotly, pyvis);
- `efootprint[boaviztapi]`: offline fallback for the Boavizta server builders, used when https://api.boavizta.org is unreachable;
- `efootprint[all]`: both.

Start with the independent [e-commerce](https://github.com/Boavizta/e-footprint/blob/main/notebooks/ecommerce.ipynb) or
[Industrial IoT](https://github.com/Boavizta/e-footprint/blob/main/notebooks/iot_industrial.ipynb) notebook. Each runs sequentially and
includes numerical inspection, an experiment on a duplicate and interface exports.
[Versions without plots](https://github.com/Boavizta/e-footprint/tree/main/notebooks/) and complete Python readings are generated from
the same sources. The website retains executed charts and numerical outputs.

<figure>
    <img src="https://raw.githubusercontent.com/Boavizta/e-footprint/main/images/obj_relationships_graph_example.png" width="400" alt="object relationships graph">
    <figcaption>Object relationships graph: usage patterns in deep blue, user journey in blue, user journey steps in pale blue, jobs in gold, infra hardware in red. Hover over a node to get the numerical values of its environmental and technical attributes. For simplifying the graph the Network and Hardware nodes are not shown.</figcaption>
</figure>

<figure>
    <img src="https://raw.githubusercontent.com/Boavizta/e-footprint/main/images/device_population_fab_footprint_calculus_graph_example.png" width="900" alt="simple calculation graph">
    <figcaption>Calculation graph: user inputs in gold, hypothesis in darkred, and intermediate calculations in pale blue. Hover over a node to read the formula.</figcaption>
</figure>

### To launch jupyter:

```sh
# Todo once to setup jupyter kernel
poetry run ipython kernel install --user --name=efootprint-kernel
# Start Jupyter server with poetry
poetry run jupyter notebook notebooks/ecommerce.ipynb
```

### Regenerate example presentations

Canonical sources live under `efootprint/modeling_examples/*/_authoring/`.
Conversion needs development dependencies but does not run a scenario:

```sh
poetry run python -m docs_sources.doc_utils.modeling_examples convert
poetry run python -m docs_sources.doc_utils.modeling_examples convert --check
# Explicit execution queries normal data-backed builders:
poetry run python -m docs_sources.doc_utils.modeling_examples build-docs
poetry run python -m docs_sources.doc_utils.modeling_examples regenerate ecommerce
# Build the whole documentation, including references and downloads:
poetry run python -m docs_sources.doc_utils.main
poetry run mkdocs build --strict
```

`regenerate` saves only the initial model, with stable IDs. It does not save later
experiments. Normal modeler exports use the tutorial's reader-selected directory.

## Run with Docker

No local Python setup needed: build the image once, write your model script, then run it inside the
container.

```sh
docker build --build-arg EFOOTPRINT_VERSION=<version> -t efootprint .
docker run --rm -v "$PWD":/work efootprint python /work/build_model.py
```

The current directory is mounted at `/work` inside the container, so `build_model.py` (and any file
paths it references, e.g. an output HTML graph) resolves relative to your working directory. See
[Dockerfile](https://github.com/Boavizta/e-footprint/blob/main/Dockerfile). This image isn't published anywhere yet — build it locally as above.

## Dev setup

Check out [INSTALL.md](https://github.com/Boavizta/e-footprint/blob/main/INSTALL.md).

# Code logic

The code has been architectured to separate modeling from optimization from API logic. The goal is to make contribution to the modeling logic as straightforward as possible.

- Modules that deal with modeling logic are located in [efootprint/core](https://github.com/Boavizta/e-footprint/tree/main/efootprint/core).
- Optimizations (having the model rerun the right calculations whenever an input attribute or a link between objects changes) are dealt with in [efootprint/abstract_modeling_classes](https://github.com/Boavizta/e-footprint/tree/main/efootprint/abstract_modeling_classes).
- All json serialization / deserialization logic, that is essential for making the web interface work, are found in [efootprint/api_utils](https://github.com/Boavizta/e-footprint/tree/main/efootprint/api_utils).

# Contributing

Check out [CONTRIBUTING.md](https://github.com/Boavizta/e-footprint/blob/main/CONTRIBUTING.md)

# License

[GNU Affero General Public License v3.0](https://github.com/Boavizta/e-footprint/blob/main/LICENSE)
