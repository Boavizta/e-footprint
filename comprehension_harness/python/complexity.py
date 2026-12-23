"""How hard each function of a Python file is to read: its cognitive complexity ("Cognitive Complexity",
G. A. Campbell). One point for each break in the flow (``if``, ``elif``, ``else``, a conditional expression, a
``match``, a loop and its ``else``, an ``except``, a run of one logical operator), and one more for each level an
``if``, a conditional expression, a ``match``, a loop or an ``except`` is nested in.

A function here is one a reader meets on its own: a ``def``, or a lambda outside any. A lambda or a comprehension
inside a function is read where it stands, so its points are that function's, one level deeper; the loop and the
filter of a comprehension are no point. A ``def`` inside another holds its own points, from no nesting. Each point is
one function's alone: the complexity of several functions is their sum.

Standard library only.
"""
import ast
from dataclasses import dataclass
from types import CodeType

COMPREHENSIONS = (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)
LOOPS = (ast.For, ast.AsyncFor, ast.While)
# What Python writes after a function's name for the code of a lambda or a generator expression inside it.
INLINE = ".<locals>.<"


@dataclass
class MeasuredFunction:
    fn: str  # Its ``__qualname__``, unique in the file: a second one of the same name is "<name> (2)".
    line: int
    complexity: int
    qualname: str  # As its code object has it.
    first_line: int  # Its first decorator's, else its own: where its code object says it starts.
    end_line: int


def function_of(functions: list[MeasuredFunction], code: CodeType) -> MeasuredFunction | None:
    """The function a code object is, or is inline in; None for the code of a module or of a class."""
    name = code.co_qualname.partition(INLINE)[0]
    return next((function for function in functions if function.qualname == name
                 and function.first_line <= code.co_firstlineno <= function.end_line), None)


def measure(text: str) -> list[MeasuredFunction]:
    functions: list[MeasuredFunction] = []

    def add(owner: MeasuredFunction | None, points: int) -> None:
        if owner is not None:
            owner.complexity += points

    def declare(node, said: str, qualname: str) -> MeasuredFunction:
        first = min([node.lineno, *(decorator.lineno for decorator in getattr(node, "decorator_list", []))])
        times = 1 + sum(function.fn.partition(" (")[0] == said for function in functions)
        functions.append(MeasuredFunction(said if times == 1 else f"{said} ({times})", node.lineno, 0, qualname, first,
                                          node.end_lineno))
        return functions[-1]

    def visit_all(nodes, owner, nesting: int, within: str) -> None:
        for node in nodes:
            if node is not None:
                visit(node, owner, nesting, within)

    def visit(node, owner: MeasuredFunction | None, nesting: int, within: str, named: str = "lambda") -> None:
        """``within`` opens the qualified name of what is defined here; ``named`` is what a lambda is assigned to."""
        def go(*nodes, deeper: int = 0) -> None:
            visit_all(nodes, owner, nesting + deeper, within)

        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            go(*node.decorator_list, node.args, node.returns)
            qualname = within + node.name
            visit_all(node.body, declare(node, qualname, qualname), 0, f"{qualname}.<locals>.")
        elif isinstance(node, ast.Lambda):
            go(node.args)
            if owner is None:
                visit(node.body, declare(node, within + named, f"{within}<lambda>"), 0, within)
            else:
                go(node.body, deeper=1)
        elif isinstance(node, ast.ClassDef):
            go(*node.decorator_list, *node.bases, *node.keywords)
            visit_all(node.body, owner, nesting, f"{within}{node.name}.")
        elif isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name):
            visit(node.value, owner, nesting, within, named=node.targets[0].id)
        elif isinstance(node, ast.If):
            add(owner, 1 + nesting)
            visit_branches(node, owner, nesting, within)
        elif isinstance(node, LOOPS):
            add(owner, 1 + nesting + bool(node.orelse))
            go(*([node.test] if isinstance(node, ast.While) else [node.target, node.iter]))
            go(*node.body, *node.orelse, deeper=1)
        elif isinstance(node, ast.ExceptHandler):
            add(owner, 1 + nesting)
            go(node.type)
            go(*node.body, deeper=1)
        elif isinstance(node, ast.Match):
            add(owner, 1 + nesting)
            go(node.subject)
            go(*node.cases, deeper=1)
        elif isinstance(node, ast.IfExp):
            add(owner, 1 + nesting)
            go(node.test)
            go(node.body, node.orelse, deeper=1)
        elif isinstance(node, COMPREHENSIONS):
            first, *others = node.generators
            go(first.iter)
            results = [node.key, node.value] if isinstance(node, ast.DictComp) else [node.elt]
            go(*first.ifs, *others, *results, deeper=1)
        elif isinstance(node, ast.BoolOp):
            add(owner, 1)
            visit_run(node, owner, nesting, within)
        else:
            go(*ast.iter_child_nodes(node))

    def visit_branches(node: ast.If, owner, nesting: int, within: str) -> None:
        visit(node.test, owner, nesting, within)
        visit_all(node.body, owner, nesting + 1, within)
        if not node.orelse:
            return
        add(owner, 1)
        # An `elif` is an `if` alone under the `else`, written where the first one is.
        [other, *more] = node.orelse
        if isinstance(other, ast.If) and not more and other.col_offset == node.col_offset:
            visit_branches(other, owner, nesting, within)
        else:
            visit_all(node.orelse, owner, nesting + 1, within)

    def visit_run(node: ast.BoolOp, owner, nesting: int, within: str) -> None:
        """What a run of one operator joins: the same operator in parentheses goes on with the run."""
        for value in node.values:
            if isinstance(value, ast.BoolOp) and type(value.op) is type(node.op):
                visit_run(value, owner, nesting, within)
            else:
                visit(value, owner, nesting, within)

    visit(ast.parse(text), None, 0, "")
    return functions
