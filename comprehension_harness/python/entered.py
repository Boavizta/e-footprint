"""Which functions of the app a test ran (``entered`` of a story, ``comprehension_harness/stack.md`` § 1): those its
body entered between its first call and its last, and those its calls stand in.

The interpreter says each function that starts, whatever its thread (``sys.monitoring``, Python 3.12): nothing is
added to the app's code. It is listened to while a case of a declared narrative runs, and at no other time. The
code of a dependency is heard once, then no more.

A case of a journey opens on its seed (``seeded`` of ``journey.py``): what ran before it is the app starting, the
same in every journey, and is left out unless it runs again once the user has acted or time has passed.
"""
import sys
from pathlib import Path
from types import CodeType
from typing import Callable

from comprehension_harness.python.complexity import MeasuredFunction, function_of, measure

# The numbers of `sys.monitoring` that no debugger, coverage or profiler takes.
FREE_TOOLS = (3, 4)


class EnteredFunctions:
    def __init__(self, root: Path, app_file: Callable[[str], str | None], is_reading: Callable[[], bool]):
        """``app_file`` gives a file of the app as a path from ``root``, None for any other; ``is_reading`` says
        that this thread computes a watch, whose calls are not the app's."""
        self.root, self.app_file, self.is_reading = root, app_file, is_reading
        self.measured: dict[str, list[MeasuredFunction]] = {}
        self.tool: int | None = None
        self.forget()

    def forget(self) -> None:
        # Code objects by identity: two files can hold equal ones.
        self.seen: dict[int, CodeType] = {}
        self.entered: dict[int, CodeType] = {}
        self.tellers: dict[int, CodeType] = {}
        self.at_start: dict[int, CodeType] = {}
        self.has_acted: Callable[[], bool] = lambda: True
        self.is_telling = False
        # How many of `entered` the last call came after.
        self.told = 0

    def start(self) -> None:
        self.forget()
        self.tool = next((tool for tool in FREE_TOOLS if sys.monitoring.get_tool(tool) is None), None)
        if self.tool is None:
            raise RuntimeError(f"narrate collector: other tools hold {FREE_TOOLS} of sys.monitoring, so nothing can say "
                               f"which functions a narrative's test runs")
        sys.monitoring.use_tool_id(self.tool, "narrate-collector")
        starts = sys.monitoring.events.PY_START
        sys.monitoring.register_callback(self.tool, starts, self.enters)
        sys.monitoring.set_events(self.tool, starts)

    def stop(self) -> None:
        sys.monitoring.set_events(self.tool, sys.monitoring.events.NO_EVENTS)
        sys.monitoring.register_callback(self.tool, sys.monitoring.events.PY_START, None)
        sys.monitoring.free_tool_id(self.tool)
        self.tool = None

    def enters(self, code: CodeType, _offset: int):
        if self.app_file(code.co_filename) is None:
            return sys.monitoring.DISABLE
        if self.is_reading():
            return None
        key = id(code)
        self.seen[key] = code
        if self.is_telling and key not in self.entered and (key not in self.at_start or self.has_acted()):
            self.entered[key] = code
        return None

    def seeded(self, has_acted: Callable[[], bool]) -> None:
        """What ran so far is the app starting. ``has_acted`` says that this thread answers what came after."""
        seen = self.seen.copy()
        self.forget()
        self.seen, self.at_start, self.has_acted = seen, seen.copy(), has_acted

    def tells(self, code: CodeType | None) -> None:
        """A call of the body, in the function ``code`` is; None for a template's."""
        self.is_telling = True
        self.told = len(self.entered)
        if code is not None and self.app_file(code.co_filename) is not None:
            self.tellers[id(code)] = code

    def story(self) -> list[dict]:
        """The functions, those the calls stand in first; one of no complexity is left out."""
        def measured(code: CodeType) -> tuple[str, MeasuredFunction | None]:
            file = self.app_file(code.co_filename)
            if file not in self.measured:
                self.measured[file] = measure((self.root / file).read_text())
            return file, function_of(self.measured[file], code)

        rows: dict[tuple[str, str], dict] = {}
        ran = [*((code, True) for code in self.tellers.values()),
               *((code, False) for code in list(self.entered.values())[:self.told])]
        for code, tells in ran:
            file, function = measured(code)
            if function is not None and function.complexity:
                row = {"file": file, "fn": function.fn, "line": function.line, "complexity": function.complexity}
                rows.setdefault((file, function.fn), {**row, "tells": True} if tells else row)
        return list(rows.values())
