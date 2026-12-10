"""Maintainer script: write a new e-footprint version everywhere a release carries it.

The version lives in `pyproject.toml` and `efootprint/version.py`, and in every tracked document saved
at the current version: the reference documents of the integration tests (compared byte for byte with
a fresh export) and the packaged modeling examples. Fixtures pinned to a past version
(`tests/api_utils_tests/`) are left alone. See RELEASE_PROCESS.md.

Usage:
    python scripts/bump_version.py 27.5.0
"""
import re
import subprocess
import sys
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parent.parent
# Git pathspecs, where `*` also crosses folders. Only tracked files are rewritten, which leaves out the
# documents the tests generate beside the references.
CURRENT_VERSION_DOCUMENTS = ("tests/integration_tests/*.json", "efootprint/modeling_examples/*.json")


def replace_once(path: Path, pattern: str, replacement: str):
    content, nb_replacements = re.subn(pattern, replacement, path.read_text(encoding="utf-8"), flags=re.MULTILINE)
    if nb_replacements != 1:
        raise ValueError(f"Expected one version in {path}, found {nb_replacements}.")
    path.write_text(content, encoding="utf-8")


def bump_version(new_version: str):
    if not re.fullmatch(r"\d+\.\d+\.\d+", new_version):
        raise ValueError(f"Expected a version of the form x.y.z, got {new_version!r}.")
    documents = subprocess.run(
        ["git", "ls-files", "--", *CURRENT_VERSION_DOCUMENTS],
        cwd=REPOSITORY, check=True, capture_output=True, text=True).stdout.splitlines()

    replace_once(REPOSITORY / "pyproject.toml", r'^version = "[^"]*"$', f'version = "{new_version}"')
    replace_once(REPOSITORY / "efootprint" / "version.py", r'^__version__ = "[^"]*"$',
                 f'__version__ = "{new_version}"')
    for document in documents:
        replace_once(REPOSITORY / document, r'^(\s*"efootprint_version": )"[^"]*"', rf'\g<1>"{new_version}"')

    print(f"Wrote version {new_version} to pyproject.toml, efootprint/version.py and {len(documents)} documents:")
    print("\n".join(f"  {document}" for document in documents))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    bump_version(sys.argv[1])
