"""The pytest plugin that writes what each test crossed (``comprehension_harness/stack.md`` § 1).

A project loads it for every run: ``pytest_plugins = ["comprehension_harness.python.collector"]`` in the conftest of
its tests. For the lifetime of a run it is the collector of the project's own calls, the module ``stack.calls`` of
the configuration names, and of no other project's: a dependency's calls stay inert. Each ``narrate``, ``event``,
``section``, ``planned`` or ``built`` call a test crosses is a hit: its sentence, its watch's value, the frame of
the call and the repository's frames above it. A ``built`` call is a ``planned`` hit whose change is ``built``, and
a phase keeps its first crossing alone: one tells where the place lands. A call a template makes is a hit at its
tag, under the frames that rendered the template. Each hit names its pytest phase (``setup``, ``call`` or
``teardown``), with timing and hit limits starting afresh for each phase. A test's hits are its story; a test file's
stories are one JSON array at ``<cache>/stories/<the file, "/" written "__">.json``, deleted when the file's run
starts and written when it ends. A test that crosses no call has no story, but for a reproduction (``@reproduces``
of ``declare.py``): its story is the bug's evidence, and holds how the test fails whatever it crossed. The cases it
names (``observed_cases``) are in its story too, and a hit made in one says which. The story of a declared
narrative's case also says which functions of the app its body ran (``entered.py``).

A hit carries no identity: the tools derive ``<file>#<function>#<ordinal>`` from the source index. A frame's
function is its ``__qualname__``, as the index names it; its line and column are where the call expression
starts, as ``ast`` has them.

A run started for a person and not for the pages writes no story and deletes none: with
``COMPREHENSION_STORIES=off`` in its environment, as a debug run of one test has it, the calls are collected as
ever and the story files are left as the last whole run wrote them.

Under pytest-xdist a file's tests run in several processes: each worker hands its stories to the controller,
which writes the files when the run ends. Two runs of one file at the same time each write it whole: the last to
write leaves its stories, and none holds the other's.
"""
import dataclasses
import datetime
import hashlib
import importlib
import itertools
import json
import math
import os
import re
import threading
import time
from pathlib import Path

import pytest

from comprehension_harness.python.declare import cases_of_the_run, forget_cases
from comprehension_harness.python.entered import EnteredFunctions
from comprehension_harness.python.source_index import TEMPLATE_FN, TEMPLATE_TAG

CONFIG_FILE = "comprehension.config.json"
# A site keeps its first hits of a phase in full and counts the rest: a test that loops over a narrated line
# would otherwise pay a stack and a watch per pass.
MAX_HITS_PER_SITE = 50
# What a story keeps of the message a test failed with: an assertion's own lines, not the values it prints after.
MAX_FAILURE_CHARS = 1200
PYTEST_HINT = re.compile(r"^\s*(?:Use -v+ to get more diff|Omitting \d+ identical items, use -v+ to show)\s*$")
# The colours a run gives its terminal, which pytest writes into the message of a comparison that fails.
TERMINAL_SEQUENCE = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]")
# The environment of a run that writes no story: a debug run of one test would leave its file's stories with one.
STORIES_SWITCH = "COMPREHENSION_STORIES"
WORKER_OUTPUT = "narrate_stories"


def digest(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def find_root(start: Path) -> Path:
    """The nearest folder holding the configuration, from ``start`` upwards: the repository root."""
    for folder in (start, *start.parents):
        if (folder / CONFIG_FILE).is_file():
            return folder
    raise pytest.UsageError(f"narrate collector: no {CONFIG_FILE} in {start} or a folder above it")


def plain(value, depth: int = 0):
    """A watch's value as plain JSON."""
    if value is None or isinstance(value, (bool, int, str)):
        return value
    if isinstance(value, float):
        return value if math.isfinite(value) else str(value)
    if depth > 5:
        return "…"
    if isinstance(value, dict):
        return {str(key): plain(item, depth + 1) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [plain(item, depth + 1) for item in value]
    if isinstance(value, (set, frozenset)):
        return sorted((plain(item, depth + 1) for item in value), key=repr)
    if isinstance(value, (datetime.date, datetime.time)):
        return value.isoformat()
    if dataclasses.is_dataclass(value) and not isinstance(value, type):
        return {field.name: plain(getattr(value, field.name), depth + 1) for field in dataclasses.fields(value)}
    return str(value)


def title_of(item) -> str:
    """The one title of a test: its ``@titled``, ``@reproduces`` or ``@planned_test`` string, else its function's
    name, with pytest's ``[case]`` after it when the test is parametrized. A journey's case is without it: the browser
    it ran in is not part of what it tells."""
    marker = next(filter(None, map(item.get_closest_marker, ("titled", "reproduces", "planned_test"))), None)
    name = getattr(item, "originalname", None) or item.name
    case = "" if item.get_closest_marker("journey") else item.name[len(name):]
    return (marker.args[0] if marker else name) + case


class StoryRecorder:
    def __init__(self, config):
        self.root = find_root(Path(config.rootpath).resolve())
        settings = json.loads((self.root / CONFIG_FILE).read_text())
        if not isinstance(settings.get("cache"), str):
            raise pytest.UsageError(f'narrate collector: {CONFIG_FILE} — "cache" is not a string')
        self.stories_dir = self.root / settings["cache"] / "stories"
        stack = settings.get("stack")
        if not isinstance(stack, dict) or not isinstance(stack.get("calls"), str):
            raise pytest.UsageError(f'narrate collector: {CONFIG_FILE} — "stack.calls" names the module this '
                                    f'project imports narrate, event, planned and built from')
        self.calls = importlib.import_module(stack["calls"])
        self.is_worker = hasattr(config, "workerinput")
        self.writes = os.environ.get(STORIES_SWITCH, "").lower() != "off"
        self.config = config
        self.own_files = {os.path.realpath(self.calls.__file__), os.path.realpath(__file__)}
        self.relative_paths: dict[str, str | None] = {}
        self.app_folders = tuple(settings.get("source", {}).get("app", ()))
        self.test_folders = tuple(settings.get("tests", {}).get("roots", ()))
        self.positions: dict[tuple, tuple[int, int]] = {}
        self.tag_columns: dict[tuple[str, int], int] = {}
        self.order: dict[str, int] = {}
        # The stories of a run, by test file, until they are written.
        self.pending: dict[str, list[dict]] = {}
        self.started: set[str] = set()
        # What this run last wrote of each test file, hashed: the file is this run's while it still holds that.
        self.written: dict[str, str] = {}
        self.current: dict | None = None
        # Whether this thread is computing a watch: a server's thread crosses calls while a test's reads one.
        self.reading = threading.local()
        self.entered = EnteredFunctions(self.root, self.app_file, lambda: self.is_reading)

    # ── Frames ──────────────────────────────────────────────────────────────────────────────────────

    def relative(self, filename: str) -> str | None:
        """A file of the repository as a path from its root; None for any other, and for this stack's own."""
        if filename not in self.relative_paths:
            path = os.path.realpath(filename)
            # `<frozen runpy>`, `<string>`: code that is no file.
            is_file = not filename.startswith("<")
            inside = is_file and path.startswith(f"{self.root}{os.sep}") and path not in self.own_files
            parts = Path(path).relative_to(self.root).parts if inside else ()
            foreign = any(part.startswith(".") or part in ("node_modules", "site-packages") for part in parts)
            self.relative_paths[filename] = "/".join(parts) if inside and not foreign else None
        return self.relative_paths[filename]

    def app_file(self, filename: str) -> str | None:
        """A file of the app as a path from the root: under ``source.app`` of the configuration, and no test."""
        file = self.relative(filename)
        return file if file and file.startswith(self.app_folders) and not file.startswith(self.test_folders) else None

    def position(self, frame) -> tuple[int, int]:
        """Where the expression a frame is running starts: the call, for the frame of a call."""
        key = (frame.f_code, frame.f_lasti)
        if key not in self.positions:
            line, _, column, _ = next(itertools.islice(frame.f_code.co_positions(), frame.f_lasti // 2, None))
            # A code object compiled without positions has the line alone.
            self.positions[key] = (frame.f_lineno, 1) if line is None or column is None else (line, column + 1)
        return self.positions[key]

    def frame(self, frame, file: str) -> dict:
        line, column = self.position(frame)
        code = frame.f_code
        return {"file": file, "line": line, "column": column,
                "fn": None if code.co_name.startswith("<") else code.co_qualname}

    def site_of(self, kind: str, where) -> dict:
        """Where a call was made: its frame, or for a template's call the place its tag says."""
        in_template = isinstance(where, self.calls.Place)
        filename, line = (where.file, where.line) if in_template else (where.f_code.co_filename, where.f_lineno)
        file = self.relative(filename)
        if file is None:
            raise RuntimeError(f"{kind} call at {filename}:{line} is outside the repository {self.root}: a site is "
                               f"a file of it")
        # A template's tag sits in no function: it is named as the source index names it, and its column is
        # where the tag opens on its line.
        return {"file": file, "line": line, "column": self.tag_column(filename, line), "fn": TEMPLATE_FN} \
            if in_template else self.frame(where, file)

    def tag_column(self, filename: str, line: int) -> int:
        key = (filename, line)
        if key not in self.tag_columns:
            written = Path(filename).read_text().split("\n")[line - 1:line]
            tag = TEMPLATE_TAG.search(written[0]) if written else None
            self.tag_columns[key] = tag.start() + 1 if tag else 1
        return self.tag_columns[key]

    # ── Hits ────────────────────────────────────────────────────────────────────────────────────────

    def collect(self, kind, sentence, watch, frame, planned_as, step=None) -> None:
        test = self.current
        if self.is_reading:
            return  # Made by the collector to compute a watch: the app does not make it.
        if test is None:
            return  # Outside a test (an import, a fixture of the session): nobody's story.
        if test["phase"] == "call" and kind not in ("planned", "section"):
            self.entered.tells(None if isinstance(frame, self.calls.Place) else frame.f_code)
        site = self.site_of(kind, frame)
        file = site["file"]
        # A `built` call stands for a place of a plan: its first crossing tells where the place lands, and the
        # others tell nothing more. A place on a path a test loops over is no loop over a narrated site.
        key = (test["phase"], file, site["line"])
        if planned_as is not None and planned_as[2] == "built" and key in test["tallies"]:
            return
        counted = {"file": file, "line": site["line"], "phase": test["phase"], "kept": 0, "omitted": 0}
        tally = test["tallies"].setdefault(key, counted)
        if tally["kept"] >= MAX_HITS_PER_SITE:
            tally["omitted"] += 1
            return
        tally["kept"] += 1
        stack = []
        above = frame.above if isinstance(frame, self.calls.Place) else frame.f_back
        while above is not None:
            own = self.relative(above.f_code.co_filename)
            if own is not None:
                stack.append(self.frame(above, own))
            above = above.f_back
        hit = {"kind": kind, "sentence": sentence, "watch": self.read(watch), "site": site, "stack": stack,
               "phase": test["phase"],
               "atMs": round((time.perf_counter() - test["started"]) * 1000, 1)}
        if step is not None:
            hit["step"] = step
        in_case = cases_of_the_run().current
        if in_case is not None:
            hit["case"] = in_case
        if planned_as is not None:
            feature, slug, change, expect, place = planned_as
            hit["planned"] = {"feature": feature, "slug": slug, **({} if place is None else {"place": place}),
                              "change": change}
            if expect is not None:
                # What this crossing should have seen: said once for the place, or computed for the crossing.
                hit["expect"] = self.read(expect)
        test["hits"].append(hit)

    def seeded(self, has_acted) -> None:
        """The case of a journey told what it stands on: a narrative it tells starts here (``entered.py``)."""
        self.current["hits"], self.current["tallies"] = [], {}
        self.entered.seeded(has_acted)

    @property
    def is_reading(self) -> bool:
        return getattr(self.reading, "active", False)

    def read(self, said):
        """A watch's value, or what a place expects: a function is called, anything else is the value."""
        if said is None:
            return None
        self.reading.active = True
        try:
            return plain(said() if callable(said) else said)
        except Exception as error:  # A watch documents a run and never fails it.
            return {"error": f"{type(error).__name__}: {error}"}
        finally:
            self.reading.active = False

    # ── Tests ───────────────────────────────────────────────────────────────────────────────────────

    def test_file(self, item) -> str | None:
        path = os.path.realpath(str(item.path))
        return Path(path).relative_to(self.root).as_posix() if path.startswith(f"{self.root}{os.sep}") else None

    @pytest.hookimpl(trylast=True)
    def pytest_collection_modifyitems(self, items):
        for index, item in enumerate(items):
            self.order[item.nodeid] = index + 1
            where = f"{item.location[0]}:{(item.location[1] or 0) + 1}"
            for node, mark in item.iter_markers_with_node("narrative"):
                if not isinstance(node, pytest.Class):
                    raise pytest.UsageError(f"{where} — a narrative is declared on a test class: "
                                            f"@narrative(\"…\") above `class Test…`")
                if len(mark.args) != 1 or not isinstance(mark.args[0], str) or mark.kwargs:
                    raise pytest.UsageError(f"{where} — a narrative is declared with declare.py: "
                                            f"@narrative(\"<title>\")")
            if item.get_closest_marker("canonical") and not item.get_closest_marker("narrative"):
                raise pytest.UsageError(f"{where} — @canonical marks the reference case of a narrative, "
                                        f"and this test is in none")

    @pytest.hookimpl(hookwrapper=True)
    def pytest_runtest_protocol(self, item, nextitem):
        file = self.test_file(item)
        if file is None:
            yield
            return
        if file not in self.started and self.writes:
            # A file's run rewrites its stories from nothing: a run that dies leaves none to be read as fresh.
            self.started.add(file)
            self.story_file(file).unlink(missing_ok=True)
        forget_cases()
        self.current = {"hits": [], "tallies": {}, "phase": "setup", "started": time.perf_counter(), "reports": []}
        is_told = item.get_closest_marker("narrative") is not None
        if is_told:
            self.entered.start()
        try:
            yield
        finally:
            if is_told:
                self.entered.stop()
            test, self.current = self.current, None
        if test["hits"] or item.get_closest_marker("reproduces"):
            self.pending.setdefault(file, []).append(self.story(item, file, test))
        if not self.is_worker and (nextitem is None or self.test_file(nextitem) != file):
            self.write(file)

    def start_phase(self, phase: str) -> None:
        if self.current is not None:
            self.current["phase"] = phase
            self.current["started"] = time.perf_counter()

    @pytest.hookimpl(hookwrapper=True, tryfirst=True)
    def pytest_runtest_setup(self, item):
        self.start_phase("setup")
        yield

    @pytest.hookimpl(hookwrapper=True, tryfirst=True)
    def pytest_runtest_call(self, item):
        self.start_phase("call")
        outcome = yield
        marker = item.get_closest_marker("canonical")
        expected = marker.kwargs.get("steps") if marker else None
        if expected and outcome.excinfo is None and self.current is not None:
            observed = list(dict.fromkeys(hit["step"] for hit in self.current["hits"]
                                         if hit.get("phase") == "call" and hit.get("step") in expected))
            if observed != list(expected):
                outcome.force_exception(AssertionError(
                    f"Narrative reference sequence differs: expected {list(expected)!r}, observed {observed!r}"))

    @pytest.hookimpl(hookwrapper=True, tryfirst=True)
    def pytest_runtest_teardown(self, item, nextitem):
        self.start_phase("teardown")
        yield

    @pytest.hookimpl(hookwrapper=True)
    def pytest_runtest_makereport(self, item, call):
        outcome = yield
        if self.current is not None:
            self.current["reports"].append(outcome.get_result())

    def failure(self, report) -> dict | None:
        """How a test failed, for a story: the message and the line, of a failure a run expected too."""
        crash = getattr(getattr(report, "longrepr", None), "reprcrash", None)
        if crash is None or report.outcome == "passed":
            return None
        # What pytest adds for whoever reads a terminal is no part of how the test failed: its colours, its hints.
        lines = TERMINAL_SEQUENCE.sub("", crash.message).split("\n")
        said = "\n".join(line for line in lines if not PYTEST_HINT.search(line))
        message = said if len(said) <= MAX_FAILURE_CHARS else f"{said[:MAX_FAILURE_CHARS]}…"
        return {"message": message, "file": self.relative(str(crash.path)), "line": crash.lineno}

    def story(self, item, file: str, test: dict) -> dict:
        reports = test["reports"]
        unexpected = next((r for r in reports if r.outcome != "passed"), None)
        # A failure the run expected is reported as a skip: a story says which of the two it was.
        state = "xfailed" if hasattr(unexpected, "wasxfail") else unexpected.outcome if unexpected else \
            "passed" if reports else None
        call = next((r for r in reports if r.when == "call"), None)
        narrative = item.get_closest_marker("narrative")
        story = {
            "file": file,
            "test": title_of(item),
            "narrative": {"title": narrative.args[0]} if narrative else None,
            "canonical": item.get_closest_marker("canonical") is not None,
            "order": self.order.get(item.nodeid, len(self.order) + 1),
            "state": state,
            "durationMs": None if call is None else round(call.duration * 1000, 1),
            "hits": test["hits"],
        }
        if narrative and self.app_folders:
            story["entered"] = self.entered.story()
        if item.get_closest_marker("reproduces"):
            story["reproduction"] = True
            cases = cases_of_the_run().cases
            if cases:
                story["cases"] = [{key: plain(said) for key, said in case.items()} for case in cases]
        failed = self.failure(unexpected) if unexpected else None
        if failed:
            story["failure"] = failed
        capped = [tally for tally in test["tallies"].values() if tally["omitted"]]
        if capped:
            story["capped"] = capped
        return story

    # ── Story files ─────────────────────────────────────────────────────────────────────────────────

    def story_file(self, file: str) -> Path:
        return self.stories_dir / f"{file.replace('/', '__')}.json"

    def write(self, file: str) -> None:
        stories = self.pending.pop(file, [])
        if not stories or not self.writes:
            return
        target = self.story_file(file)
        # Tests of one file that ran in two stretches of a run are one file's stories: the earlier stretch is read
        # back while the file is still as this run wrote it. Another run of the file at the same time may have
        # written it since: its stories are replaced, never merged, or each test would be told twice.
        text = target.read_text() if file in self.written and target.exists() else None
        earlier = json.loads(text) if text is not None and digest(text) == self.written[file] else []
        merged = json.dumps(sorted(earlier + stories, key=lambda story: story["order"]), indent=2, ensure_ascii=False)
        self.stories_dir.mkdir(parents=True, exist_ok=True)
        # Whole or not at all: a run writing the same file at the same instant never leaves it half of each.
        partial = target.with_name(f"{target.name}.{os.getpid()}.tmp")
        partial.write_text(merged)
        os.replace(partial, target)
        self.written[file] = digest(merged)

    @pytest.hookimpl(optionalhook=True)
    def pytest_testnodedown(self, node, error):
        for file, stories in json.loads(getattr(node, "workeroutput", {}).get(WORKER_OUTPUT, "{}")).items():
            self.pending.setdefault(file, []).extend(stories)

    def pytest_sessionfinish(self, session):
        if self.is_worker:
            self.config.workeroutput[WORKER_OUTPUT] = json.dumps(self.pending)
            return
        for file in list(self.pending):
            self.write(file)

    def pytest_unconfigure(self, config):
        self.calls.install_collector(None)


def pytest_configure(config):
    config.addinivalue_line("markers", "narrative(title): the test class tells a narrative (declare.py)")
    config.addinivalue_line("markers", "canonical: the reference case of its narrative (declare.py)")
    config.addinivalue_line("markers", "titled(title): the test's title, when its name cannot hold it (declare.py)")
    config.addinivalue_line("markers", "planned_test(title): a test to write, with an empty body (declare.py)")
    config.addinivalue_line("markers", "reproduces(title): a test that fails today, for a bug to fix (declare.py)")
    recorder = StoryRecorder(config)
    config.pluginmanager.register(recorder, "narrate-collector")
    recorder.calls.install_collector(recorder.collect)
