import os
import re
import shutil
from pathlib import Path

from efootprint.agent_guide.topics import read_topic
from efootprint.agent_guide.guide import render_guide
from efootprint.narrate import planned, built

from docs_sources.doc_utils.generate_object_reference import (
    build_doc_placeholder_handlers, generate_object_reference)
from efootprint.logger import logger
from efootprint.utils.placeholder_resolver import resolve_placeholders
from docs_sources.doc_utils.modeling_examples import build_example_documentation, registered_presentations

file_path = os.path.dirname(os.path.abspath(__file__))
mkdocs_sourcefiles = os.path.join(file_path, "..", "mkdocs_sourcefiles")
generated_mkdocs_sourcefiles = os.path.join(file_path, "..", "generated_mkdocs_sourcefiles")


def wipe_out_folder_while_keeping_file(folder_path, file_to_keep):
    for item in os.listdir(folder_path):
        item_path = os.path.join(folder_path, item)

        if item == file_to_keep:
            continue

        if os.path.isfile(item_path) or os.path.islink(item_path):
            os.unlink(item_path)  # Delete the file or symbolic link
        elif os.path.isdir(item_path):
            shutil.rmtree(item_path)  # Recursively delete the directory


logger.info("Wiping out generated_mkdocs_sourcefiles")
wipe_out_folder_while_keeping_file(generated_mkdocs_sourcefiles, file_to_keep=".gitignore")
logger.info("Generating object reference")
generate_object_reference()
logger.info("Copying changelog and manually written doc files to generated_mkdocs_sourcefiles")
with open(os.path.join(file_path, "..", "..", "CHANGELOG.md"), "r") as file:
    changelog = file.read()

changelog = changelog.replace("./", "https://github.com/Boavizta/e-footprint/tree/main/")

with open(os.path.join(generated_mkdocs_sourcefiles, "Changelog.md"), "w") as file:
    file.write(changelog)

# Copy the entire directory tree, resolving placeholders in hand-written .md files
planned("agent-guidance#canonical-topics:website-topics", "Copy packaged canonical pages through `read_topic`, preserving their existing website URLs and avoiding duplicate source pages.")
planned("agent-guidance#guide-assembly:website-guide", "Write the guide page with `render_guide` using website links and the same canonical sections as command output.")
placeholder_handlers = build_doc_placeholder_handlers()
for root, _, files in os.walk(mkdocs_sourcefiles):
    rel_dir = os.path.relpath(root, mkdocs_sourcefiles)
    dest_dir = os.path.join(generated_mkdocs_sourcefiles, rel_dir) if rel_dir != "." \
        else generated_mkdocs_sourcefiles
    os.makedirs(dest_dir, exist_ok=True)
    for filename in files:
        src_path = os.path.join(root, filename)
        dest_path = os.path.join(dest_dir, filename)
        if filename.endswith(".md"):
            with open(src_path, "r") as src_file:
                rendered = resolve_placeholders(src_file.read(), placeholder_handlers)
            with open(dest_path, "w") as dest_file:
                dest_file.write(rendered)
        else:
            shutil.copy2(src_path, dest_path)

# Execute after copying hand-written files, so canonical scenarios own their pages.
built("executable-modeling-documentation#presentations:docs-build")
for presentation in registered_presentations():
    logger.info(f"Executing {presentation.id} documentation")
    paths = build_example_documentation(presentation, output_dir=Path(generated_mkdocs_sourcefiles))
    content = paths["reading"].read_text()
    # MkDocs serves each Markdown page in its own directory; raw HTML iframe URLs
    # are not rewritten like Markdown image/link URLs.
    resource_name = paths["resources"].name
    content = content.replace(f'src="{resource_name}/', f'src="../{resource_name}/')
    content = content.replace(f"src='{resource_name}/", f"src='../{resource_name}/")
    content = re.sub(r'(<iframe[^>]*src="([^"]+)")',
                     r'<p><a href="\2" target="_blank">Open visualization in a full window</a></p>\n\1', content)
    download_dir = Path(generated_mkdocs_sourcefiles) / "downloads"
    download_dir.mkdir(exist_ok=True)
    for suffix in (".ipynb", "_without_plots.ipynb", ".py", "_without_plots.py"):
        filename = f"{presentation.id}{suffix}"
        shutil.copyfile(Path(file_path).parents[1] / "notebooks" / filename, download_dir / filename)
    downloads = (f"[Notebook](downloads/{presentation.id}.ipynb) · "
                 f"[Notebook without plots](downloads/{presentation.id}_without_plots.ipynb) · "
                 f"[Python](downloads/{presentation.id}.py) · "
                 f"[Python without plots](downloads/{presentation.id}_without_plots.py)\n\n")
    paths["reading"].write_text(downloads + content)
