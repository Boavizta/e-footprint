# Modeling from Python

Build a model with the public modeling classes, their `from_defaults()` constructors and the
input values described in each class reference. Give quantities units and keep their data sources
and assumptions with the values. The [e-commerce tutorial](tutorial.md) shows a complete model,
numerical analysis, comparison and export.

## Updating and inspecting a model

For everyday modeling, you rarely need to read the implementation of
`efootprint.abstract_modeling_classes`. Use explainable values to define inputs, `.explain()` to
trace how a result was calculated and where its data came from, and `ModelingUpdate` when several
inputs need to change together.

The framework in `efootprint.abstract_modeling_classes` tracks which inputs and relationships each
calculation reads. Assigning an input on a live model validates the change and invalidates affected
results. Reading a result computes what it needs. A later read reuses that result until an input it
depends on changes. Validation also checks guards during an edit, so an invalid update fails at the
update boundary.

A `ModelingUpdate` batch is validated as a whole and rolls back if it fails. The
[methodology](methodology.md) explains how to interpret the results and decide which assumptions
to refine.

<!-- @planned object-library#guide
A section on reusing hardware across models: add to an ObjectLibrary, make from it, save it alone or in a
workspace file. -->

## Investigating a suspected library bug

Start with the input descriptions, units and the smallest model that reproduces the unexpected
result. Check its assumptions and inspect the explanation. If that still points to a library bug,
inspect the relevant code in `abstract_modeling_classes` and its reactive core to understand
validation, dependency tracking or recomputation. Include the minimal example and the observed and
expected results in a draft report, following [modeling with an AI agent](modeling_with_ai.md).
