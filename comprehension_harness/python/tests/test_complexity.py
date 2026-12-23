"""The measure of a function (`complexity.py`): the points each break in the flow gives, whose they are, and what a
function is called."""
import textwrap

import pytest

from comprehension_harness.python.complexity import function_of, measure


def scores(text: str) -> list[tuple[str, int]]:
    return [(function.fn, function.complexity) for function in measure(textwrap.dedent(text))]


@pytest.mark.parametrize("body, points", [
    ("if a: b()\nelif c: d()\nelse: e()", 3),
    ("if a:\n    b()\nelse:\n    if c: d()", 4),
    ("for x in a:\n    if x: b()", 3),
    ("while a: b()\nelse: c()", 2),
    ("match a:\n    case 1: b()\n    case 2: c()", 1),
    ("try:\n    a()\nexcept E:\n    if b: c()", 3),
    ("return a and b and (c and d) or e", 2),
    ("return a if b else c if d else e", 3),
    ("return [x for x in a if x]", 0),
    ("return [1 if x else 2 for x in a]", 2),
    ("return sorted(a, key=lambda x: 1 if x else 2)", 2),
    ("with a:\n    return not b", 0),
])
def test_a_break_in_the_flow_is_a_point_and_one_more_a_level(body, points):
    assert scores(f"def f():\n{textwrap.indent(body, '    ')}\n") == [("f", points)]


NAMED = """
    rate = lambda x: 1 if x else 2


    class Basket:
        size = property(lambda self: 1 if self else 2)

        @property
        def due(self):
            def within():
                if self: pass
            if self:
                return [1 if x else 2 for x in self]

        @due.setter
        def due(self, value):
            self.x = value or 0
"""


def test_a_def_holds_its_own_points_and_a_second_function_of_a_name_says_so():
    assert scores(NAMED) == [("rate", 1), ("Basket.lambda", 1), ("Basket.due", 4), ("Basket.due.<locals>.within", 1),
                             ("Basket.due (2)", 1)]


def test_a_code_object_is_placed_on_the_function_it_is_or_is_inline_in():
    text = textwrap.dedent(NAMED)
    functions, space = measure(text), {}
    exec(compile(text, "basket.py", "exec"), space)
    due, size = space["Basket"].due, space["Basket"].size

    inside = [code for code in due.fget.__code__.co_consts if hasattr(code, "co_qualname")]
    codes = [space["rate"].__code__, size.fget.__code__, due.fget.__code__, *inside, due.fset.__code__]
    assert [function_of(functions, code).fn for code in codes] == [
        "rate", "Basket.lambda", "Basket.due", "Basket.due.<locals>.within", "Basket.due (2)"]
    assert function_of(functions, compile(text, "basket.py", "exec")) is None
