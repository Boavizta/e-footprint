# Agent guide modeling recipes

Help modelers read a footprint at several levels, reopen a saved model, and reuse assumption values when building a model in Python.

## Problem

In the matched 27.2.0 wheel trials, all three unprompted workers with access to the guide found it. Together they inspected 15 Python source files, compared with 44 across the three runs with the guide unavailable. Prompting workers to start with the guide reduced tool calls and tokens for each brief compared with leaving it for them to discover. Guide availability alone had mixed effects on total effort. All nine scripts ran independently, all 15 exports opened, and five comparison dashboards rendered. There was one run per brief and condition, so the results describe these sessions.

Agents still spent time figuring out how to read an attributed breakdown. Two workers confused an import result with the model they wanted to reopen. All three explicitly prompted workers initially reused an input object that was already attached to another model object.

## The change

- Extend the existing attribution how-to with one runnable model that shows footprints by country and by job, then drills into the jobs serving one country. Break down that country's hosted inference by physical source and lifecycle phase using period totals from the matrix. Show how to get the same breakdown as hourly series through the attribution API.
- Extend the e-commerce tutorial from saving a model or comparison for the interface through reopening it in Python and continuing the analysis.
- Teach assumption reuse while the e-commerce tutorial builds its database and web tiers. Show how to copy an existing input value and how to give each model object its own value for a common assumption.
- Make the error for reusing an owned numeric input explain how to retry with a copy.

## Behavioral requirements

- **reuse-hint** The error for reusing a numeric assumption owned by another model object identifies both inputs and offers `.copy()` as a fix.
- **reject-reuse-safely** A live edit or batch rejected for reusing a numeric assumption preserves every input and its owner, so the modeler can retry on the same model.

## Not doing

- Reconciliation and round-trip verification exercises in the tutorials.
