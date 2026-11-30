# Serving docs locally

    mkdocs serve

# Building docs

    poetry run python -m docs_sources.doc_utils.main
    poetry run mkdocs build --strict

# Deploying on github pages

    mkdocs gh-deploy