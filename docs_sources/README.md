# Serving docs locally

    mkdocs serve

# Building docs

    poetry run python -m docs_sources.doc_utils.modeling_examples convert
    poetry run python -m docs_sources.doc_utils.main
    poetry run mkdocs build --strict

Convert without presentation IDs when editing a shared source so all of its
tutorial and guide downloads are refreshed together.

The database and server-to-server guides' conceptual explanations live in
`doc_utils/database_modeling.md` and `doc_utils/server_to_server_interaction.md`.
Their `<!-- worked-example -->` markers insert the selected cells from the
canonical e-commerce source; edit those cells to change the executable model.
Conversion derives each guide's
cleared notebooks, Python files and reading. Website execution uses the same
composition, with local reference links; standalone downloads use public URLs.

# Deploying on github pages

    mkdocs gh-deploy

# Writing tutorials

Guide the reader through one model: introduce an object's role before creating
it, explain the links as they are added, and interpret the computed results.
Explain units, sourced inputs and defaults on first use. Distinguish work per
operation from usage volume, and per-device activity from deployment. Keep
parameter values in the code and consequential assumptions in the prose;
implementation history and documentation-generation mechanics belong here,
rather than in the modeling lesson.
