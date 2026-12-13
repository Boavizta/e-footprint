"""What a test declares to the comprehension tools (``comprehension_harness/stack.md``).

- ``@narrative("<title>")`` on a test class declares a narrative. The class docstring's first paragraph is its
  summary; its first test is the reference case unless one is marked ``@canonical``; the others are variants.
  ``rides_on=("<title>", …)`` names the narratives it rides on: where it crosses their steps, its page folds them
  into one row that links theirs. ``tags=("mechanism",)`` or ``("doc",)`` labels what it is about, and changes
  nothing else.
- ``@planned_test("<feature>#<slug>: <title> [<rule-slug>]")`` on a test function with an empty body is a test to
  write, the bracket only when the test owns a rule of the spec. It is skipped by a run and listed by the plan.
- ``@titled("<feature>#<slug>: <title> [<rule-slug>]")`` gives a written test the title a function name cannot hold.
  A test without it is titled by its function's name.
- ``@canonical(steps=("<flow>:<step>", …))`` declares an intended reference order. Its sentences live in
  ``narrate.planned`` calls beside the code. A written test keeps this order and promotes those calls to
  ``narrate(sentence, step="<flow>:<step>")``; its test-body first crossings must match the declared order.
  On a written test, ``planned=("<flow>:<step>", …)`` beside it is the whole order a plan leaves: ``steps`` stays
  what the run crosses today, and takes that order once the plan is built.
- ``@reproduces("<feature>#<slug>: <title>")`` is a written test that fails today, for the bug its piece
  fixes: it asserts what should be. A run expects its failure, strictly: the fix cannot land without the
  declaration becoming ``@titled``, under the same title. Its story is the bug's evidence, so it observes
  everything it has to and asserts once, at its end: a story stops where its test fails. It is one test, not
  one a case: it reads its cases itself (``titles.py`` refuses a parametrized one).

All five are pytest markers. ``collector.py`` reads them when it writes a test's story; ``source_index.py``
and ``titles.py`` read them from the source.
"""
import dis

import pytest

# What the bytecode of a body that is a docstring, ``pass`` or ``...`` is made of, across Python versions.
_EMPTY_BODY = {"RESUME", "RETURN_CONST", "LOAD_CONST", "RETURN_VALUE", "NOP"}


def has_empty_body(function) -> bool:
    """A body that is a docstring, ``pass`` or ``...`` and nothing else: a test to write."""
    return {instruction.opname for instruction in dis.get_instructions(function.__code__)} <= _EMPTY_BODY


def _title(decorator: str, title) -> str:
    if not isinstance(title, str) or not title.strip():
        raise TypeError(f"@{decorator}(…) takes the test's title, a string, not {title!r}")
    return title


TAGS = ("mechanism", "doc")


def narrative(title: str, *, rides_on: tuple[str, ...] = (), tags: tuple[str, ...] = ()):
    """What the declaration says beside its title is read from the source (``source_index.py``): the mark holds
    the title alone."""
    if not isinstance(rides_on, tuple) or not all(isinstance(ridden, str) and ridden.strip() for ridden in rides_on):
        raise TypeError(f"@narrative(…, rides_on=…) takes a tuple of narrative titles, not {rides_on!r}")
    if not isinstance(tags, tuple) or not all(tag in TAGS for tag in tags):
        raise ValueError(f"a narrative's tags are a tuple among {TAGS}, not {tags!r}")
    return pytest.mark.narrative(_title("narrative", title))

canonical = pytest.mark.canonical


def titled(title: str):
    return pytest.mark.titled(_title("titled", title))


def reproduces(title: str):
    _title("reproduces", title)

    def declare(function):
        expected = pytest.mark.xfail(strict=True, reason=f"reproduces: {title}")
        return expected(pytest.mark.reproduces(title)(function))

    return declare


def planned_test(title: str):
    _title("planned_test", title)

    def declare(function):
        code = function.__code__
        if not has_empty_body(function):
            raise TypeError(
                f"{code.co_filename}:{code.co_firstlineno} — @planned_test stands on a test with an empty body; "
                f"a written test carries its title with @titled(…)")
        return pytest.mark.skip(reason=f"planned: {title}")(pytest.mark.planned_test(title)(function))

    return declare
