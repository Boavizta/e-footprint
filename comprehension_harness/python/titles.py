"""The test titles of the Python stack (``comprehension_harness/stack.md`` § 3), read with ``ast``.

    python3 -m comprehension_harness.python.titles < files.json

Reads ``[{file, text}]`` on its input and prints ``[{file, tests, stands, journeyCases, journeys}]`` in the same
order.
It is asked for a file's text and not for the checkout: the lot check reads a test file on both sides of a
commit.

- A test is a function named ``test_…`` at the top of the file or in a class named ``Test…``. Its title is its
  function's name, or the string of ``@titled("…")`` above it. ``@planned_test("…")`` on a function with an
  empty body is a test to write, and ``@reproduces("…")`` a written test that fails today for a bug to fix
  (``declare.py``). A written test declared with a title carries ``body``, a short hash of its lines from its
  ``def`` down: what an approval holds of a reproduction, which is not edited to pass. A reproduction is one
  test: a parametrized one is refused. It carries ``helpers`` too, what it rests on in its own file, each by its
  name and the hash of its lines (``rests_on``): a fixture changed under a test changes what the test runs on.
- A stand is the line that opens a test, a class or another declaration of the file or of a class: its first
  decorator when it has one. ``definitionLine`` marks the declaration after decorators, so ``@planned``
  comments can bind across blank lines and from inside the decorator header.
- A journey case is ``@planned_case("<feature>", "<screen>", "<title>")`` on a test with an empty body, in a
  class under ``@journey("<name>", …)`` (``journey.py``): a case a feature will add to that journey. It is no
  test of the file until it is written. A written case carries the journey's name in ``journey``.
  The feature is a string, or a constant of the file holding one.
- A journey is a class under ``@journey("<name>", who="…", wants="…", …)``. Its screens are those its cases reach,
  ``screen(page, "<id>", …)``, and those a feature will add, ``@planned_screen("<feature>", "<id>", …)`` on the
  class, whether or not it has run. An id is a string, or a constant of the file holding one.

A file that is not Python has no test and no stand. A Python file the parser refuses, or a title that is not
one string, stops the command with the file and the line.

Standard library only.
"""
import ast
import hashlib
import json
import re
import sys
import textwrap

TITLE_DECORATORS = ("titled", "planned_test", "reproduces")
DEFINITION = re.compile(r"(?:async\s+)?(?:def|class)\s+")


class Refusal(Exception):
    """Something that does not have the contract's shape, said with its file and its line."""


def parse(file: str, text: str) -> ast.Module:
    try:
        return ast.parse(text)
    except SyntaxError as error:
        raise Refusal(f"{file}:{error.lineno} — the Python parser refuses the file: {error.msg}") from None


def name_position(node, lines: list[str]) -> tuple[int, int]:
    """Where the name of a function or of a class is written: the line of its ``def`` and the name's column."""
    keyword = DEFINITION.match(lines[node.lineno - 1], node.col_offset)
    return node.lineno, (keyword.end() if keyword else node.col_offset) + 1


def opening_line(node) -> int:
    """The line that opens a definition: its first decorator's, else its own."""
    return min([node.lineno, *(decorator.lineno for decorator in getattr(node, "decorator_list", []))])


def declaration_stand(node, label: str, test: str | None = None) -> dict:
    line = opening_line(node)
    return {"line": line, "label": label, "test": test,
            **({"definitionLine": node.lineno} if line != node.lineno else {})}


def decorator_name(decorator) -> str | None:
    function = decorator.func if isinstance(decorator, ast.Call) else decorator
    if isinstance(function, ast.Name):
        return function.id
    return function.attr if isinstance(function, ast.Attribute) else None


def is_test_function(node) -> bool:
    return isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name.startswith("test_")


def is_test_class(node) -> bool:
    return isinstance(node, ast.ClassDef) and node.name.startswith("Test")


def has_empty_body(function) -> bool:
    """A body that is a docstring, ``pass`` or ``...`` and nothing else."""
    def says_nothing(statement) -> bool:
        return isinstance(statement, ast.Expr) and isinstance(statement.value, ast.Constant)

    return all(isinstance(statement, ast.Pass) or says_nothing(statement) for statement in function.body)


def declared_title(function, file: str) -> tuple[str, str | None]:
    """A function's title and what declares it, ``planned_test`` for a test to write and ``reproduces`` for one
    that fails today, as its decorators say; refuses a title that is not one string, two titles, a title on a
    function pytest does not collect, a planned test with a body, a reproduction without one or run a case at a
    time."""
    found = [d for d in function.decorator_list if decorator_name(d) in TITLE_DECORATORS]
    if not found:
        return function.name, None
    where = f"{file}:{found[0].lineno}"
    if len(found) > 1:
        raise Refusal(f"{where} — a test has one title: @titled(…), @planned_test(…) or @reproduces(…), not two")
    decorator, kind = found[0], decorator_name(found[0])
    arguments = decorator.args if isinstance(decorator, ast.Call) and not decorator.keywords else []
    if len(arguments) != 1 or not isinstance(arguments[0], ast.Constant) or not isinstance(arguments[0].value, str):
        raise Refusal(f"{where} — @{kind}(…) takes the test's title as one literal string")
    if not function.name.startswith("test_"):
        raise Refusal(f"{where} — @{kind}(…) stands on a test function, and pytest does not collect `{function.name}`")
    if kind == "planned_test" and not has_empty_body(function):
        raise Refusal(f"{where} — @planned_test stands on a test with an empty body; "
                      f"a written test carries its title with @titled(…)")
    if kind == "reproduces" and has_empty_body(function):
        raise Refusal(f"{where} — @reproduces stands on a written test, which fails today; "
                      f"a test to write is declared with @planned_test(…)")
    if kind == "reproduces" and any(decorator_name(d) == "parametrize" for d in function.decorator_list):
        raise Refusal(f"{where} — @reproduces stands on one test, and this one is parametrized: a plan draws one "
                      f"run and one failure. It reads its cases itself, then asserts once")
    return arguments[0].value, kind


def lines_hash(lines: list[str], first: int, last: int) -> str:
    """The lines ``first`` to ``last`` of a file, hashed, their indentation and the spaces that end a line left
    out."""
    written = "\n".join(line.rstrip() for line in lines[first - 1:last])
    return hashlib.sha1(textwrap.dedent(written).encode()).hexdigest()[:12]


def body_hash(function, lines: list[str]) -> str:
    """A test as written, hashed: its lines from its ``def`` down. Its decorators are left out, so a
    reproduction declared a written test under the same title keeps its hash."""
    return lines_hash(lines, function.lineno, function.end_lineno)


def is_fixture(node) -> bool:
    return (isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
            and any(decorator_name(decorator) == "fixture" for decorator in node.decorator_list))


def declared_name(statement) -> str | None:
    """The name a statement of the file's top level declares: a function's, a class's, a variable's."""
    if isinstance(statement, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
        return statement.name
    if not isinstance(statement, (ast.Assign, ast.AnnAssign)):
        return None
    target = statement.targets[0] if isinstance(statement, ast.Assign) else statement.target
    return target.id if isinstance(target, ast.Name) else None


def named_by(node, top: dict) -> set[str]:
    """The declarations of the file's top level (``top``, by name) that one names: those whose name it reads and
    binds nowhere itself, and the fixtures its parameters ask for, where pytest fills them (a test, a fixture)."""
    inside = [inner for inner in ast.walk(node) if inner is not node]
    filled = is_test_function(node) or is_fixture(node)
    parameters = [*node.args.posonlyargs, *node.args.args, *node.args.kwonlyargs] if filled else []
    asked = {parameter.arg for parameter in parameters}
    declarations = (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)
    bound = ({inner.id for inner in inside if isinstance(inner, ast.Name) and not isinstance(inner.ctx, ast.Load)}
             | {inner.arg for inner in inside if isinstance(inner, ast.arg)}
             | {inner.name for inner in inside if isinstance(inner, declarations)})
    read_there = {inner.id for inner in inside if isinstance(inner, ast.Name)} - bound
    return {name for name in top if name in read_there or (name in asked and is_fixture(top[name]))}


def rests_on(test, top: dict, lines: list[str]) -> list[dict]:
    """What a test rests on in its own file, each by its name and the hash of its lines, decorators included: the
    fixtures it asks for and the functions, classes and constants of the file's top level it names, then what
    those name in turn. A ``conftest.py`` is not followed: which one fills a parameter is pytest's to say, not
    one file's text. Nor is what the test does not name: a fixture used by every test, a mark of the module."""
    found, to_read = set(), [test]
    while to_read:
        for name in named_by(to_read.pop(), top) - found:
            if top[name] is not test:
                found.add(name)
                to_read.append(top[name])
    return [{"name": name, "hash": lines_hash(lines, opening_line(top[name]), top[name].end_lineno)}
            for name in sorted(found)]


def slug(text: str) -> str:
    """A journey's or a case's name as its folder and its page are named: what ``journey.py`` writes under, and what
    a screen is addressed by."""
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:70]


def string_said(node, constants: dict[str, str]) -> str | None:
    """The string an expression is: a literal, or a constant of the file holding one."""
    if isinstance(node, ast.Name):
        return constants.get(node.id)
    return node.value if isinstance(node, ast.Constant) and isinstance(node.value, str) else None


def journey_declared(node) -> tuple[str, ast.Call] | None:
    """The journey a class walks and the decorator that says it, ``@journey("<name>", …)``."""
    for decorator in node.decorator_list:
        if decorator_name(decorator) == "journey" and isinstance(decorator, ast.Call) and decorator.args:
            name = decorator.args[0]
            if isinstance(name, ast.Constant) and isinstance(name.value, str):
                return name.value, decorator
    return None


def journey_name(node) -> str | None:
    found = journey_declared(node)
    return found[0] if found else None


def journeys(file: str, tree: ast.Module, constants: dict[str, str]) -> list[dict]:
    """The journeys of a file, each with its screens in the order the file first names them. In a file that
    declares one, a call no journey holds or whose names are not strings is refused: its screen would be missing
    from the list in silence."""
    if not any(isinstance(node, ast.ClassDef) and journey_name(node) for node in ast.walk(tree)):
        return []
    found = []

    def name_screen(node: ast.Call, called: str, journey: dict | None) -> None:
        is_planned = called == "planned_screen"
        where = f"{file}:{node.lineno}"
        said = [string_said(argument, constants) for argument in node.args[:2]]
        screen_id, feature = said[1] if len(said) == 2 else None, said[0] if said and is_planned else None
        if screen_id is None or (is_planned and feature is None):
            raise Refusal(f"{where} — {called}(…) names its screen{' and its feature' if is_planned else ''} by a "
                          f"string, or a constant of the file holding one")
        if journey is None:
            raise Refusal(f'{where} — {called}(…) stands in a class under @journey("<name>", …)')
        known = next((screen for screen in journey["screens"] if screen["id"] == screen_id), None)
        if known is None:
            journey["screens"].append({"id": screen_id, "line": node.lineno, "visits": 0 if is_planned else 1,
                                       **({"plannedBy": feature} if is_planned else {})})
        elif not is_planned:
            # A planned screen a case reaches is one the journey has.
            if known["visits"] == 0:
                known["line"] = node.lineno
            known["visits"] += 1
            known.pop("plannedBy", None)

    def visit(node, journey: dict | None) -> None:
        declared = journey_declared(node) if isinstance(node, ast.ClassDef) else None
        if declared:
            name, decorator = declared
            intent = {keyword.arg: string_said(keyword.value, constants) for keyword in decorator.keywords}
            journey = {"name": name, "slug": slug(name),
                       **{key: intent[key] for key in ("who", "wants") if intent.get(key)}, "screens": [],
                       "file": file, "line": decorator.lineno, "column": decorator.col_offset + 1}
            found.append(journey)
        called = node.func.id if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) else None
        if called in ("screen", "planned_screen"):
            name_screen(node, called, journey)
        # The decorators of a definition stand above its body.
        above = getattr(node, "decorator_list", [])
        for child in [*above, *(child for child in ast.iter_child_nodes(node) if child not in above)]:
            visit(child, journey)

    visit(tree, None)
    return found


def planned_case(function, file: str, journey: str | None, constants: dict[str, str]) -> dict | None:
    """The case a function declares with ``@planned_case(…)``, if it does; refuses one that is not three strings,
    that stands outside a journey, on a function pytest does not collect, on a body, or beside a title."""
    found = [d for d in function.decorator_list if decorator_name(d) == "planned_case"]
    if not found:
        return None
    decorator = found[0]
    where = f"{file}:{decorator.lineno}"
    arguments = decorator.args if isinstance(decorator, ast.Call) and not decorator.keywords else []
    said = [string_said(arguments[0], constants), string_said(arguments[1], {}), string_said(arguments[2], {})] \
        if len(arguments) == 3 else []
    if len(found) > 1 or len(said) != 3 or not all(said):
        raise Refusal(f"{where} — @planned_case(feature, screen, title) takes three strings, the feature a string "
                      f"or a constant of the file holding one")
    if journey is None:
        raise Refusal(f"{where} — @planned_case stands on a test of a class under @journey(\"<name>\", …)")
    if not function.name.startswith("test_"):
        raise Refusal(f"{where} — @planned_case stands on a test function, and pytest does not collect "
                      f"`{function.name}`")
    if any(decorator_name(d) in TITLE_DECORATORS for d in function.decorator_list) or not has_empty_body(function):
        raise Refusal(f"{where} — @planned_case stands on a test with an empty body; "
                      f"a written case carries its title with @titled(…)")
    return {"feature": said[0], "journey": journey, "screen": said[1], "title": said[2], "file": file,
            "line": decorator.lineno, "column": decorator.col_offset + 1}


def read(file: str, text: str) -> dict:
    """What one file's text holds: its tests, in file order, and what each of its lines opens."""
    answer = {"file": file, "tests": [], "stands": [], "journeyCases": [], "journeys": []}
    if not file.endswith(".py"):
        return answer
    lines = text.split("\n")
    tree = parse(file, text)
    constants = {node.targets[0].id: node.value.value for node in tree.body
                 if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name)
                 and isinstance(node.value, ast.Constant) and isinstance(node.value.value, str)}
    top = {declared_name(node): node for node in tree.body if declared_name(node)}

    def visit(statements, collected: bool, journey: str | None) -> None:
        for node in statements:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                case = planned_case(node, file, journey, constants)
                if case:
                    answer["journeyCases"].append(case)
                    answer["stands"].append(declaration_stand(node, f'case "{case["title"]}"'))
                    continue
                title, declared_by = declared_title(node, file)
                test = collected and is_test_function(node)
                if test:
                    line, column = name_position(node, lines)
                    answer["tests"].append({"title": title, "line": line, "column": column,
                                            "planned": declared_by == "planned_test",
                                            **({"journey": journey} if journey is not None and declared_by == "titled"
                                               and not has_empty_body(node) else {}),
                                            **({"reproduction": True} if declared_by == "reproduces" else {}),
                                            **({"body": body_hash(node, lines), "helpers": rests_on(node, top, lines)}
                                               if declared_by in ("titled", "reproduces") else {})})
                answer["stands"].append(declaration_stand(node, f'test "{title}"' if test else node.name,
                                                          title if test else None))
            elif isinstance(node, ast.ClassDef):
                answer["stands"].append(declaration_stand(node, node.name))
                visit(node.body, collected and is_test_class(node), journey_name(node) or journey)
            elif isinstance(node, (ast.Assign, ast.AnnAssign)):
                target = node.targets[0] if isinstance(node, ast.Assign) else node.target
                if isinstance(target, ast.Name):
                    answer["stands"].append({"line": node.lineno, "label": target.id, "test": None})

    visit(tree.body, True, None)
    answer["journeys"] = journeys(file, tree, constants)
    return answer


def is_asked_file(one) -> bool:
    return isinstance(one, dict) and all(isinstance(one.get(key), str) for key in ("file", "text"))


def main() -> int:
    try:
        asked = json.load(sys.stdin)
        if not isinstance(asked, list) or not all(is_asked_file(one) for one in asked):
            raise Refusal("the input is not [{file, text}], a file's path and its text each")
        answers = [read(one["file"], one["text"]) for one in asked]
    except json.JSONDecodeError as error:
        print(f"comprehension-titles: the input is not JSON — {error}", file=sys.stderr)
        return 1
    except Refusal as refusal:
        print(f"comprehension-titles: {refusal}", file=sys.stderr)
        return 1
    json.dump(answers, sys.stdout)
    return 0


if __name__ == "__main__":
    sys.exit(main())
