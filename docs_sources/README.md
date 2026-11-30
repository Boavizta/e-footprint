# Serving docs locally

    mkdocs serve

# Building docs

    poetry run python -m docs_sources.doc_utils.main
    poetry run mkdocs build --strict

The database guide's conceptual explanation lives in
`doc_utils/database_modeling.md`. Its `<!-- worked-example -->` marker inserts
the selected imports and database cells from the canonical e-commerce source;
edit those cells to change the executable model. Conversion derives the guide's
cleared notebooks, Python files and reading. Website execution uses the same
composition, with local reference links; standalone downloads use public URLs.

# Deploying on github pages

    mkdocs gh-deploy
