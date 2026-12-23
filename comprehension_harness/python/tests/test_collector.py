"""The collector of the Python stack: the story `collector.py` writes for a test that crosses a site.

A small project is run by its own pytest process, as a test run is, and its story file is read back.
"""
import json
import os
import subprocess
import sys

import pytest

from comprehension_harness.python.tests.conftest import REFERENCE_CALLS, ROOT, run_stack, source_index

CHECKOUT = '''
    from shop.narrate import event, narrate, planned


    def pay(amount):
        event("The customer presses Pay.")
        planned("gift-cards#deduct-the-card", "The amount due **loses the card's balance**.")
        return charge(amount)


    def charge(amount):
        narrate("The amount **is charged**.",
                lambda: {"amount": amount, "seen": {2, 1}})
        return {"charged": amount}


    def audit(amounts):
        for amount in amounts:
            narrate("Each amount is **audited**.", lambda: {"ratio": 1 / amount})
'''
PROJECT = {
    "comprehension.config.json": '{"cache": "cache", "stack": {"calls": "shop.narrate"}}',
    # A project's calls are its own copy of the reference, in its own package.
    "shop/narrate.py": REFERENCE_CALLS.read_text(),
    "pytest.ini": "[pytest]\n",
    "conftest.py": 'pytest_plugins = ["comprehension_harness.python.collector"]\n',
    "cache/stories/checks__test_quiet.py.json": "[]",
    "shop/checkout.py": CHECKOUT,
    "checks/test_quiet.py": "def test_crosses_nothing():\n    assert True\n",
    "checks/test_checkout.py": '''
        import pytest
        from shop.checkout import audit, pay
        from comprehension_harness.python.declare import canonical, narrative, planned_test, titled


        @narrative("The customer pays a basket")
        class TestPay:
            """The amount is what is charged."""

            def test_crosses_nothing(self):
                assert True

            @canonical
            def test_charges_the_amount(self):
                assert pay(3) == {"charged": 3}

            @pytest.mark.parametrize("amount", [1, 2])
            def test_charges_any_amount(self, amount):
                assert pay(amount)


        @titled("gift-cards#audit: every amount is audited")
        def test_audit():
            audit([0] + [1] * 59)


        @planned_test("gift-cards#refund-to-card: a refund goes back to the card first")
        def test_refund():
            """To write."""
    ''',
}
TEST_FILE = "checks/test_checkout.py"
CALLS, DECLARE = "from shop.narrate import", "from comprehension_harness.python.declare import"


def run_tests(root, *options, environment: dict | None = None, paths=("checks",)) -> subprocess.CompletedProcess:
    environment = {**os.environ, "PYTHONPATH": str(ROOT), **(environment or {})}
    command = [sys.executable, "-m", "pytest", *paths, "-q", "-p", "no:django", "-p", "no:cacheprovider", *options]
    return subprocess.run(command, cwd=root, env=environment, capture_output=True, text=True)


def stories_of(root) -> list[dict]:
    return json.loads((root / "cache/stories/checks__test_checkout.py.json").read_text())


def test_a_story_is_what_its_test_crossed_and_a_test_file_has_one_story_file(project):
    root = project(PROJECT)
    done = run_tests(root)
    assert done.returncode == 0 and "6 passed, 1 skipped" in done.stdout, done.stdout + done.stderr

    # A file with no story writes no file, and the story an earlier run left for it is gone.
    assert sorted(file.name for file in (root / "cache/stories").iterdir()) == ["checks__test_checkout.py.json"]
    stories = stories_of(root)
    assert [story["test"] for story in stories] == [
        "test_charges_the_amount", "test_charges_any_amount[1]", "test_charges_any_amount[2]",
        "gift-cards#audit: every amount is audited"]
    assert [story["order"] for story in stories] == sorted(story["order"] for story in stories)
    assert {(story["file"], story["state"]) for story in stories} == {(TEST_FILE, "passed")}
    assert all(story["durationMs"] >= 0 for story in stories)
    narrative = {"title": "The customer pays a basket"}
    assert [(story["narrative"], story["canonical"]) for story in stories] == [
        (narrative, True), (narrative, False), (narrative, False), (None, False)]


def test_a_hit_is_its_call_as_the_source_index_has_it_with_the_frames_above(project):
    root = project(PROJECT)
    run_tests(root)
    declare = "comprehension_harness.python.declare"
    printed = source_index(root, source="shop/", calls="shop.narrate", declare=declare).stdout
    index = json.loads(printed)
    sites = {site["line"]: site for site in index["files"]["shop/checkout.py"]["sites"]}

    hits = stories_of(root)[0]["hits"]
    assert [hit["kind"] for hit in hits] == ["event", "planned", "step"]
    for hit in hits:
        site = sites[hit["site"]["line"]]
        assert hit["site"] == {"file": "shop/checkout.py", **{key: site[key] for key in ("line", "column", "fn")}}
        assert (hit["kind"], hit["sentence"]) == (site["kind"], site["sentence"]) and hit["atMs"] >= 0
    assert hits[1]["planned"] == {"feature": "gift-cards", "slug": "deduct-the-card", "change": "changed"}
    # The repository's frames above the call, nearest first, named as the index names functions.
    assert hits[2]["watch"] == {"amount": 3, "seen": [1, 2]}
    assert [(frame["file"], frame["line"], frame["fn"]) for frame in hits[2]["stack"]] == [
        ("shop/checkout.py", 7, "pay"), (TEST_FILE, 15, "TestPay.test_charges_the_amount")]
    # One title a test: the story's, the index's first test, the title reader's.
    assert index["narratives"][0]["firstTest"] == "test_crosses_nothing"
    asked = json.dumps([{"file": TEST_FILE, "text": (root / TEST_FILE).read_text()}])
    [titles] = json.loads(run_stack("titles", stdin=asked).stdout)
    assert {story["test"].split("[")[0] for story in stories_of(root)} <= {test["title"] for test in titles["tests"]}


def test_a_watch_that_raises_is_recorded_and_a_site_keeps_its_first_fifty_hits(project):
    root = project(PROJECT)
    run_tests(root)

    audit = stories_of(root)[3]
    assert audit["state"] == "passed"
    assert audit["hits"][0]["watch"] == {"error": "ZeroDivisionError: division by zero"}
    assert audit["hits"][1]["watch"] == {"ratio": 1.0}
    assert len(audit["hits"]) == 50
    assert audit["capped"] == [{"file": "shop/checkout.py", "line": 18, "phase": "call", "kept": 50, "omitted": 10}]


def test_a_call_crossed_while_a_watch_is_computed_is_no_hit(project):
    root = project({**PROJECT, "shop/late.py": '''
        from shop.narrate import narrate


        def is_late(due):
            narrate("The day is compared.", lambda: {"due": due})
            return due < 2


        def show(dues):
            narrate("The late ones are shown.", lambda: {"late": [due for due in dues if is_late(due)]})
            narrate("One cannot be read.", lambda: {"ratio": 1 / 0})
            return is_late(dues[0])
    ''', "checks/test_checkout.py": "from shop.late import show\n\n\ndef test_shows():\n    assert show([1, 2])\n"})
    run_tests(root)

    assert [(hit["sentence"], hit["watch"]) for hit in stories_of(root)[0]["hits"]] == [
        ("The late ones are shown.", {"late": [1]}),
        ("One cannot be read.", {"error": "ZeroDivisionError: division by zero"}),
        ("The day is compared.", {"due": 1}),
    ]


def test_fixture_phases_keep_their_traces_without_consuming_the_test_body_budget_or_clock(project):
    root = project({
        **{file: text for file, text in PROJECT.items() if not file.startswith("checks/")},
        "conftest.py": '''
            from types import SimpleNamespace
            import pytest
            import comprehension_harness.python.collector as collector
            from shop.narrate import built, event, narrate

            pytest_plugins = ["comprehension_harness.python.collector"]
            clock = [0]
            collector.time = SimpleNamespace(perf_counter=lambda: clock[0])

            def touch():
                event("A stage begins.")
                narrate("The object **is touched**.")
                built("phase-checks#touch:object")

            @pytest.fixture
            def model():
                clock[0] = 10
                for _ in range(60):
                    touch()
                clock[0] = 20
                yield
                clock[0] = 40
                for _ in range(60):
                    touch()
        ''',
        TEST_FILE: '''
            from conftest import clock, touch
            from comprehension_harness.python.declare import narrative

            @narrative("An existing object is touched")
            class TestTouch:
                def test_touches(self, model):
                    clock[0] = 21
                    touch()
                    clock[0] = 30
        ''',
    })
    done = run_tests(root)
    assert done.returncode == 0, done.stdout + done.stderr

    [story] = stories_of(root)
    hits = story["hits"]
    assert {hit["phase"] for hit in hits} == {"setup", "call", "teardown"}
    body = [hit for hit in hits if hit["phase"] == "call"]
    assert [hit["kind"] for hit in body] == ["event", "step", "planned"]
    assert {hit["atMs"] for hit in body} == {1000}
    assert {hit["atMs"] for hit in hits if hit["phase"] in ("setup", "teardown")} == {10000}
    assert [hit["phase"] for hit in hits if hit.get("planned", {}).get("change") == "built"] == [
        "setup", "call", "teardown"]
    assert [(cap["phase"], cap["kept"], cap["omitted"]) for cap in story["capped"]] == [
        ("setup", 50, 10), ("setup", 50, 10), ("teardown", 50, 10), ("teardown", 50, 10)]


@pytest.mark.parametrize("failed_phase", ["setup", "teardown"])
def test_a_fixture_failure_still_reports_the_test_failure_and_its_trace(project, failed_phase):
    root = project({
        **{file: text for file, text in PROJECT.items() if not file.startswith("checks/")},
        TEST_FILE: f'''
            import pytest
            from shop.checkout import pay

            @pytest.fixture
            def model():
                pay(1)
                if {failed_phase!r} == "setup":
                    raise ValueError("fixture setup failed")
                yield
                pay(2)
                raise ValueError("fixture teardown failed")

            def test_uses_model(model):
                pay(3)
        ''',
    })
    done = run_tests(root)
    assert done.returncode == 1, done.stdout + done.stderr
    [story] = stories_of(root)
    assert story["state"] == "failed"
    assert f"fixture {failed_phase} failed" in story["failure"]["message"]
    assert story["hits"][-1]["phase"] == failed_phase


REPRODUCTIONS = '''
    from shop.narrate import planned
    from comprehension_harness.python.declare import reproduces


    def due(total, card):
        planned.evidence("gift-cards#deduct-the-card", "The card is **not deducted**.",
                         lambda: {"due": total}, expect=lambda: {"due": total - card})
        planned("gift-cards#deduct-the-card", "The due amount **loses the card**.", expect={"due": 6})
        return total


    @reproduces("gift-cards#deduct-the-card: the amount due loses the card's balance")
    def test_deducts():
        assert due(10, 4) == 6


    @reproduces("gift-cards#deduct-the-card: a refund goes back to the card")
    def test_refunds():
        assert "refund" == "card"
'''


BASKET = '''
    from shop.narrate import narrate, planned, section


    def before(due):
        return due if due > 0 else 0


    def is_dear(due):
        return due > 10 or due == 7


    def discount(due):
        if due > 10:
            return due - 1
        return due


    def charge(lines):
        kept = [line for line in lines if line > 0]
        narrate("The lines are **added up**.", lambda: {"dear": is_dear(len(kept))})
        due = sum(discount(line) if line else 0 for line in kept)
        section("The basket is paid")
        narrate("The basket is charged.")
        return after(due)


    def after(due):
        planned("gift-cards#card", "A card **is taken off**.")
        return due if due > 0 else 0
'''


def test_the_story_of_a_narrative_says_which_functions_its_body_ran_from_its_first_call_to_its_last(project):
    root = project({
        **PROJECT, "shop/checkout.py": BASKET,
        "comprehension.config.json": json.dumps({"cache": "cache", "stack": {"calls": "shop.narrate"},
                                                 "source": {"app": ["shop/"]}, "tests": {"roots": ["checks/"]}}),
        "checks/test_checkout.py": '''
            from comprehension_harness.python.declare import narrative
            from shop.checkout import before, charge


            def helper(lines):
                return lines if lines else None


            @narrative("A basket is paid")
            class TestPay:
                def test_charges(self):
                    assert charge(helper([before(12), 3])) == 14


            def test_in_no_narrative():
                assert charge([1]) == 1
        '''})
    done = run_tests(root)
    assert done.returncode == 0, done.stdout + done.stderr

    told, untold = stories_of(root)
    # A headline is a hit and no step: what follows the last step is left out, and so is what a watch alone ran.
    # `charge` holds the conditional of its generator, one level in.
    assert [(hit["kind"], hit["sentence"]) for hit in told["hits"]][1] == ("section", "The basket is paid")
    assert told["entered"] == [
        {"file": "shop/checkout.py", "fn": "charge", "line": 18, "complexity": 2, "tells": True},
        {"file": "shop/checkout.py", "fn": "discount", "line": 12, "complexity": 1}]
    assert "entered" not in untold


def test_a_reproduction_has_a_story_that_says_how_it_fails_whatever_it_crossed(project):
    around = {file: text for file, text in PROJECT.items() if not file.startswith("checks/")}
    root = project({**around, "checks/test_checkout.py": REPRODUCTIONS})

    done = run_tests(root)

    # A failure a run expects fails no run.
    assert done.returncode == 0 and "2 xfailed" in done.stdout, done.stdout + done.stderr
    deducts, refunds = stories_of(root)
    assert (deducts["state"], deducts["reproduction"]) == ("xfailed", True)
    assert deducts["failure"] == {"message": "assert 10 == 6\n +  where 10 = due(10, 4)", "file": TEST_FILE,
                                  "line": 14}
    hit, change = deducts["hits"]
    assert (hit["kind"], hit["watch"]) == ("planned", {"due": 10})
    assert hit["planned"] == {"feature": "gift-cards", "slug": "deduct-the-card", "change": "evidence"}
    # What a crossing should have seen is its own: computed as the watch is, or said once for the place.
    assert (hit["expect"], change["expect"], change["watch"]) == ({"due": 6}, {"due": 6}, None)
    # It crossed no call: a test that is no reproduction would have no story.
    assert (refunds["hits"], refunds["state"], refunds["failure"]["line"]) == ([], "xfailed", 19)


def test_a_reproduction_says_the_cases_it_saw_and_each_hit_the_case_it_was_made_in(project):
    around = {file: text for file, text in PROJECT.items() if not file.startswith("checks/")}
    root = project({**around, "checks/test_checkout.py": '''
        from shop.narrate import planned
        from comprehension_harness.python.declare import observed_cases, reproduces, titled


        def due(total, card):
            planned.evidence("gift-cards#deduct-the-card", "The card is **not deducted**.")
            return total


        @reproduces("gift-cards#deduct-the-card: the amount due loses the card's balance")
        def test_deducts():
            cases = observed_cases()
            for name, card, should in (("a card of 4", 4, 6), ("an empty card", 0, 10)):
                with cases.see(name, {"due": should}) as seen:
                    seen["due"] = due(10, card)
            due(1, 0)
            cases.hold()


        @titled("gift-cards#deduct-the-card: names no case")
        def test_names_none():
            due(1, 0)


        @reproduces("gift-cards#deduct-the-card: a case is named once")
        def test_names_one_twice():
            cases = observed_cases()
            for _ in range(2):
                with cases.see("a card", {"due": 1}):
                    pass
    '''})

    done = run_tests(root)

    assert done.returncode == 0 and "2 xfailed" in done.stdout, done.stdout + done.stderr
    deducts, names_none, names_one_twice = stories_of(root)
    assert deducts["cases"] == [{"name": "a card of 4", "watch": {"due": 10}, "expect": {"due": 6}},
                                {"name": "an empty card", "watch": {"due": 10}, "expect": {"due": 10}}]
    assert [hit.get("case") for hit in deducts["hits"]] == ["a card of 4", "an empty card", None]
    # The failure is the test's, at the line that holds its cases, and names those that went wrong alone.
    assert deducts["failure"] == {"message": "AssertionError: 1 of 2 cases went wrong\na card of 4: due 10, should be 6",
                                  "file": TEST_FILE, "line": 17}
    # A test starts from no case: the one before it left two.
    assert "cases" not in names_none and "case" not in names_none["hits"][0]
    assert 'two cases are named "a card"' in names_one_twice["failure"]["message"]


def test_a_failure_is_recorded_without_the_colours_of_the_run(project):
    """pytest colours the two sides of a comparison for a terminal: a story is read on a page."""
    around = {file: text for file, text in PROJECT.items() if not file.startswith("checks/")}
    root = project({**around, "checks/test_checkout.py": '''
        from comprehension_harness.python.declare import reproduces


        @reproduces("gift-cards#deduct-the-card: a card that paid is spent")
        def test_spent():
            assert {"card": "kept"} == {"card": "spent"}
    '''})

    done = run_tests(root, "--color=yes")

    assert done.returncode == 0 and "\x1b[" in done.stdout, done.stdout + done.stderr
    [story] = stories_of(root)
    message = story["failure"]["message"]
    assert "AssertionError: assert {'card': 'kept'} == {'card': 'spent'}" in message
    assert "\x1b" not in message


BUILT = '''
    from shop.narrate import built, planned, template_call


    def due(total, cards):
        planned("gift-cards#deduct-the-card:amount-due", "The due amount **loses the card**.")
        for card in cards:
            built("gift-cards#deduct-the-card:card-read")
            total -= card
        template_call("built", __file__.replace("due.py", "pages/rows.html"), 1, "", tag="gift-cards#card-row:row-id")
        return total
'''


def test_a_built_call_is_a_planned_hit_that_names_its_place_and_a_test_keeps_its_first_crossing(project):
    """One crossing tells where the place lands: a place on a path a test loops over is no loop over a site."""
    around = {file: text for file, text in PROJECT.items() if not file.startswith("checks/")}
    root = project({**around, "shop/due.py": BUILT, "shop/pages/rows.html": '{% built "gift-cards#card-row:row-id" %}\n',
                    "checks/test_checkout.py": "from shop.due import due\n\n\ndef test_due():\n"
                                               "    assert due(10, [1] * 60) == -50\n    assert due(3, [1]) == 2\n"})

    done = run_tests(root)

    assert done.returncode == 0, done.stdout + done.stderr
    [story] = stories_of(root)
    piece = {"feature": "gift-cards", "slug": "deduct-the-card"}
    # The planned call is crossed by each of the two calls of `due`; each built call is kept once, and none is
    # counted as capped.
    assert [(hit["site"]["line"], hit["sentence"], hit["planned"]) for hit in story["hits"]] == [
        (5, "The due amount **loses the card**.", {**piece, "place": "amount-due", "change": "changed"}),
        (7, "", {**piece, "place": "card-read", "change": "built"}),
        (1, "", {"feature": "gift-cards", "slug": "card-row", "place": "row-id", "change": "built"}),
        (5, "The due amount **loses the card**.", {**piece, "place": "amount-due", "change": "changed"})]
    assert story["hits"][2]["site"] == {"file": "shop/pages/rows.html", "line": 1, "column": 1, "fn": "(template)"}
    assert "capped" not in story
    # The hit is the site the index reads at that line.
    declare = "comprehension_harness.python.declare"
    index = json.loads(source_index(root, source="shop/", calls="shop.narrate", declare=declare).stdout)
    [site] = [site for site in index["files"]["shop/due.py"]["sites"] if site["line"] == 7]
    assert story["hits"][1]["site"] == {"file": "shop/due.py", **{key: site[key] for key in ("line", "column", "fn")}}


def test_a_call_a_template_makes_is_a_hit_at_its_tag_under_the_frames_that_rendered_it(project):
    """No frame of Python says where a tag is written: the tag gives its file and its line."""
    around = {file: text for file, text in PROJECT.items() if not file.startswith("checks/")}
    root = project({**around, "shop/pages/rows.html": '<ul>\n  <li>{% narrate "A row is **drawn**." kind=row.kind %}</li>\n</ul>\n',
                    "shop/pages.py": '''
        from pathlib import Path
        from shop.narrate import template_call


        def tag(kind):
            template_call("narrate", str(Path(__file__).parent / "pages/rows.html"), 2, "A row is **drawn**.",
                          lambda: {"kind": kind})


        def render(kind):
            tag(kind)
    ''', "checks/test_checkout.py": "from shop.pages import render\n\n\ndef test_rows():\n    render('card')\n"})

    done = run_tests(root)

    assert done.returncode == 0, done.stdout + done.stderr
    [story] = stories_of(root)
    [hit] = story["hits"]
    assert (hit["kind"], hit["sentence"], hit["watch"]) == ("step", "A row is **drawn**.", {"kind": "card"})
    assert hit["site"] == {"file": "shop/pages/rows.html", "line": 2, "column": 7, "fn": "(template)"}
    # The function that makes the call for the template is no frame of the story: the tag is the site.
    assert [(frame["file"], frame["fn"]) for frame in hit["stack"]] == [
        ("shop/pages.py", "render"), ("checks/test_checkout.py", "test_rows")]


RACED = "cache/stories/checks__test_raced.py.json"


def test_a_file_run_in_two_stretches_of_a_run_keeps_the_stories_of_both(project):
    root = project({**PROJECT,
                    "checks/test_raced.py": "from shop.checkout import pay\n\n\ndef test_first():\n    pay(1)\n\n\n"
                                            "def test_second():\n    pay(2)\n"})
    done = run_tests(root, paths=("checks/test_raced.py::test_first", TEST_FILE, "checks/test_raced.py::test_second"))
    assert done.returncode == 0, done.stdout + done.stderr

    assert [story["test"] for story in json.loads((root / RACED).read_text())] == ["test_first", "test_second"]


# Another run of the same file, started at the same time, writes its stories while this one runs: this run's own
# stories replace them, and a test is never told twice.
def test_the_stories_another_run_writes_meanwhile_are_replaced_never_merged(project):
    foreign = '[{"file": "checks/test_raced.py", "test": "test_first", "order": 1, "hits": []}]'
    root = project({**PROJECT,
                    "checks/test_raced.py": "import pathlib\nfrom shop.checkout import pay\n\n\n"
                                            "def test_first():\n    pay(1)\n\n\n"
                                            "def test_second():\n"
                                            f"    pathlib.Path({RACED!r}).write_text({foreign!r})\n"
                                            "    pay(2)\n"})
    done = run_tests(root, paths=("checks/test_raced.py",))
    assert done.returncode == 0, done.stdout + done.stderr

    stories = json.loads((root / RACED).read_text())
    assert [story["test"] for story in stories] == ["test_first", "test_second"]
    assert all(story["hits"] for story in stories)


def test_a_run_started_for_a_person_writes_no_story_and_leaves_those_on_file(project):
    """A debug run of one test would leave its file's stories with that test alone."""
    root = project(PROJECT)
    run_tests(root)
    whole = stories_of(root)

    done = run_tests(root, "-k", "test_audit", environment={"COMPREHENSION_STORIES": "off"})

    assert done.returncode == 0 and "1 passed" in done.stdout, done.stdout + done.stderr
    assert stories_of(root) == whole and len(whole) == 4


def timeless(stories: list[dict]) -> list[dict]:
    """Stories without what differs from a run to the next: when each hit fired, how long the test took."""
    def without_times(fields: dict) -> dict:
        return {key: fields[key] for key in fields if key not in ("atMs", "durationMs")}

    return json.loads(json.dumps(stories), object_hook=without_times)


def test_the_stories_of_a_parallel_run_are_those_of_a_plain_one(project):
    pytest.importorskip("xdist", reason="a project that does not run its tests in parallel has no such run")
    root = project(PROJECT)
    run_tests(root)
    plain = timeless(stories_of(root))

    done = run_tests(root, "-n", "2")

    assert done.returncode == 0, done.stdout + done.stderr
    assert timeless(stories_of(root)) == plain
    assert sorted(file.name for file in (root / "cache/stories").iterdir()) == ["checks__test_checkout.py.json"]


@pytest.mark.parametrize("test_file, said", [
    (f'{DECLARE} narrative\n\n\n@narrative("A flow")\ndef test_x():\n    assert True\n',
     "checks/test_bad.py:4 — a narrative is declared on a test class"),
    (f'{DECLARE} canonical\n\n\n@canonical\ndef test_x():\n    assert True\n',
     "checks/test_bad.py:4 — @canonical marks the reference case of a narrative"),
    (f'{DECLARE} planned_test\n\n\n@planned_test("a#b: c")\ndef test_x():\n    assert True\n',
     "checks/test_bad.py:4 — @planned_test stands on a test with an empty body"),
    (f'{CALLS} narrate\n\n\ndef test_x():\n    narrate("A step.", {{"amount": 3}})\n',
     "checks/test_bad.py:5 — the watch is passed as a function"),
    (f'{CALLS} planned\n\n\ndef test_x():\n    planned("NotATag", "A change.")\n',
     "checks/test_bad.py:5 — planned: 'NotATag' is not <feature>#<slug>"),
    (f'{CALLS} built\n\n\ndef test_x():\n    built("gift-cards#card-row")\n',
     "checks/test_bad.py:5 — built: 'gift-cards#card-row' is not <feature>#<slug>:<place>"),
])
def test_a_declaration_or_a_call_that_does_not_have_the_shape_fails_the_run_with_its_line(project, test_file, said):
    around = {file: text for file, text in PROJECT.items() if not file.startswith("checks/")}
    root = project({**around, "checks/test_bad.py": test_file})

    done = run_tests(root)

    assert done.returncode != 0
    assert said in done.stdout + done.stderr
