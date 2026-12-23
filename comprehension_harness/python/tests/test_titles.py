"""The title reader of the Python stack: what `titles.py` prints for a file's text."""
import json
import textwrap

import pytest

from comprehension_harness.python.tests.conftest import run_stack

TEST_FILE = textwrap.dedent('''
    import pytest
    from comprehension_harness.python.declare import narrative, planned_test, titled

    LIMIT = 3


    def helper():
        return LIMIT


    def test_plain():
        assert helper()


    # a comment right above a decorator stands on the test the decorator opens
    @pytest.mark.django_db
    @titled("gift-cards#deduct-the-card: the amount due loses the card's balance [card-first]")
    def test_deduction(client):
        assert client


    @narrative("The customer pays a basket")
    class TestPay:
        """The total is what is charged."""

        @planned_test("gift-cards#refund-to-card: a refund goes back to the card first")
        def test_refund(self):
            """To write."""

        async def test_async(self):
            assert True

        def not_a_test(self):
            pass


    class Helper:
        def test_in_no_test_class(self):
            pass
''').lstrip("\n")


def read(*files: tuple[str, str]) -> list[dict]:
    done = run_stack("titles", stdin=json.dumps([{"file": file, "text": text} for file, text in files]))
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


def test_a_test_is_titled_by_its_name_or_its_decorator_and_planned_when_it_has_no_body():
    [answer] = read(("tests/test_pay.py", TEST_FILE))

    assert answer["file"] == "tests/test_pay.py" and answer["journeyCases"] == []
    assert answer["tests"] == [
        {"title": "test_plain", "line": 11, "column": 5, "planned": False},
        {"title": "gift-cards#deduct-the-card: the amount due loses the card's balance [card-first]",
         "line": 18, "column": 5, "planned": False, "body": answer["tests"][1]["body"], "helpers": []},
        {"title": "gift-cards#refund-to-card: a refund goes back to the card first",
         "line": 27, "column": 9, "planned": True},
        {"title": "test_async", "line": 30, "column": 15, "planned": False},
    ]
    lines = TEST_FILE.split("\n")
    assert all(lines[test["line"] - 1][test["column"] - 1:].startswith("test_") for test in answer["tests"])


def test_a_reproduction_is_a_written_test_declared_to_fail_today():
    text = textwrap.dedent('''
        from comprehension_harness.python.declare import reproduces


        @reproduces("gift-cards#deduct-the-card: a card of zero is charged nothing")
        def test_zero_card():
            assert charge(0) == 0
    ''').lstrip("\n")

    [answer] = read(("tests/test_pay.py", text))

    assert answer["tests"] == [{"title": "gift-cards#deduct-the-card: a card of zero is charged nothing",
                                "line": 5, "column": 5, "planned": False, "reproduction": True,
                                "body": answer["tests"][0]["body"], "helpers": []}]


def test_a_declared_test_carries_its_body_which_its_declaration_and_its_place_do_not_move():
    def body(text: str) -> str:
        [answer] = read(("tests/test_pay.py", textwrap.dedent(text).lstrip("\n")))
        return answer["tests"][0]["body"]

    reproduction = body('''
        @reproduces("gift-cards#deduct-the-card: a card of zero is charged nothing")
        def test_zero_card():
            assert charge(0) == 0
    ''')

    # Declared a written test once it passes, moved down the file and into a class: the same test.
    assert reproduction == body('''
        import pytest


        class TestCards:
            @pytest.mark.django_db
            @titled("gift-cards#deduct-the-card: a card of zero is charged nothing")
            def test_zero_card():
                assert charge(0) == 0
    ''')
    # Asserting something else is another test.
    assert reproduction != body('''
        @titled("gift-cards#deduct-the-card: a card of zero is charged nothing")
        def test_zero_card():
            assert charge(0) >= 0
    ''')


RESTING_FILE = textwrap.dedent('''
    import pytest
    from shop import build, charge

    RATES = {"book": 5}
    UNUSED = 1


    def priced(basket):
        return [RATES[item] for item in basket]


    @pytest.fixture
    def basket():
        def counts(*items):
            return list(items)
        return priced(counts("book"))


    @pytest.fixture
    def page():
        return build()


    @titled("gift-cards#deduct-the-card: a card of zero is charged nothing")
    def test_zero_card(client, basket, total):
        page = build()
        assert charge(basket, total) == 0
''').lstrip("\n")


def test_a_declared_test_carries_what_it_rests_on_in_its_own_file_each_by_its_name_and_its_lines():
    def read_test(text: str) -> tuple[str, dict]:
        [answer] = read(("tests/test_pay.py", text))
        return answer["tests"][-1]["body"], {held["name"]: held["hash"] for held in answer["tests"][-1]["helpers"]}

    def moved(text: str) -> list[str]:
        return [name for name, lines in read_test(text)[1].items() if held.get(name) != lines]

    # The fixture it asks for, then what that names in turn. Not what another file fills or declares (`client`,
    # `total`, `charge`), nor a name it binds itself (`page` in the test, `counts` and `basket` in the helpers),
    # nor what it does not name (`UNUSED`).
    body, held = read_test(RESTING_FILE)
    assert sorted(held) == ["RATES", "basket", "priced"]

    # A fixture changed under the test moves the fixture's lines, and not the test's own.
    emptied = RESTING_FILE.replace('counts("book")', "counts()")
    assert (read_test(emptied)[0], moved(emptied)) == (body, ["basket"])
    # So does its declaration: a fixture is what its decorator makes it.
    scoped = RESTING_FILE.replace("@pytest.fixture\ndef basket", '@pytest.fixture(scope="module")\ndef basket')
    assert moved(scoped) == ["basket"]
    # Moved down the file, a declaration is the same.
    rates = 'RATES = {"book": 5}\n'
    lower = RESTING_FILE.replace(rates, "").replace("UNUSED = 1\n", f"UNUSED = 1\n{rates}")
    assert lower != RESTING_FILE and moved(lower) == []
    # A parameter fills from a fixture alone: one named as a plain function of the file asks for nothing of it.
    plain = RESTING_FILE.replace("client, basket, total", "priced").replace("charge(basket, total)", "charge(priced)")
    assert read_test(plain)[1] == {}


def test_a_stand_is_the_line_that_opens_a_test_a_class_or_a_declaration():
    [answer] = read(("tests/test_pay.py", TEST_FILE))

    stands = {stand["line"]: (stand["label"], stand["test"]) for stand in answer["stands"]}
    assert stands[4] == ("LIMIT", None)
    assert stands[7] == ("helper", None)
    assert stands[11] == ('test "test_plain"', "test_plain")
    # The first decorator opens the test: the line under a comment written above it.
    assert stands[16][1].startswith("gift-cards#deduct-the-card: ") and 18 not in stands
    assert stands[22] == ("TestPay", None)
    assert stands[26][0].startswith('test "gift-cards#refund-to-card: ')
    assert stands[33] == ("not_a_test", None)
    assert stands[38] == ("test_in_no_test_class", None)


def test_a_batch_is_answered_in_order_and_a_file_that_is_not_python_holds_nothing():
    page, script = ("specs/mission.md", "# A page\n"), ("theme/x.js", "test('a', () => {})")
    answers = read(page, ("tests/test_pay.py", TEST_FILE), script)

    assert [answer["file"] for answer in answers] == ["specs/mission.md", "tests/test_pay.py", "theme/x.js"]
    assert [len(answer["tests"]) for answer in answers] == [0, 4, 0]
    assert answers[0] == {"file": "specs/mission.md", "tests": [], "stands": [], "journeyCases": [], "journeys": []}


@pytest.mark.parametrize("source, said", [
    ('@planned_test("a#b: c")\ndef test_x():\n    assert True\n',
     "t.py:1 — @planned_test stands on a test with an empty body"),
    ('TITLE = "a#b: c"\n\n@titled(TITLE)\ndef test_x():\n    pass\n',
     "t.py:3 — @titled(…) takes the test's title as one literal string"),
    ('@titled("a")\n@planned_test("b")\ndef test_x():\n    pass\n', "t.py:1 — a test has one title"),
    ('@reproduces("a#b: c")\ndef test_x():\n    pass\n', "t.py:1 — @reproduces stands on a written test"),
    ('@reproduces("a#b: c")\n@pytest.mark.parametrize("n", [1, 2])\ndef test_x(n):\n    assert n\n',
     "t.py:1 — @reproduces stands on one test, and this one is parametrized"),
    ('@titled("a")\ndef check_x():\n    pass\n', "t.py:1 — @titled(…) stands on a test function"),
    ("def test_x(:\n    pass\n", "t.py:1 — the Python parser refuses the file"),
])
def test_a_file_that_does_not_have_the_shape_is_refused_with_its_line(source, said):
    done = run_stack("titles", stdin=json.dumps([{"file": "t.py", "text": source}]))

    assert done.returncode == 1 and done.stdout == ""
    assert f"comprehension-titles: {said}" in done.stderr


@pytest.mark.parametrize("stdin, said", [
    ("not json", "the input is not JSON"), ('[{"file": "t.py"}]', "the input is not [{file, text}]")])
def test_an_input_of_another_shape_is_refused(stdin, said):
    done = run_stack("titles", stdin=stdin)

    assert done.returncode == 1 and said in done.stderr


JOURNEY_FILE = textwrap.dedent('''
    from comprehension_harness.python.declare import titled
    from comprehension_harness.python.journey import journey, planned_case, screen

    FEATURE = "gift-cards"


    @journey("Fill a basket", who="A customer", wants="Their articles", now="2026-01-15T10:00:00Z")
    class TestFillABasket:
        @titled("adds an article")
        def test_adds_an_article(self, page):
            screen(page, "basket", why="The basket opens empty.")

        @planned_case(FEATURE, "basket", "a gift card shows its balance")
        def test_gift_card(self):
            """To write."""

        @planned_case("loyalty", "checkout", "the points earned are shown")
        def test_points(self):
            ...
''').lstrip("\n")


def test_a_journey_case_is_a_planned_case_of_a_journey_class_and_no_test_until_written():
    [answer] = read(("tests/e2e/journeys/test_basket.py", JOURNEY_FILE))

    case = {"journey": "Fill a basket", "file": "tests/e2e/journeys/test_basket.py"}
    assert answer["journeyCases"] == [
        {**case, "feature": "gift-cards", "screen": "basket", "title": "a gift card shows its balance",
         "line": 13, "column": 6},
        {**case, "feature": "loyalty", "screen": "checkout", "title": "the points earned are shown",
         "line": 17, "column": 6},
    ]
    assert [test["title"] for test in answer["tests"]] == ["adds an article"]
    stands = {stand["line"]: (stand["label"], stand["test"]) for stand in answer["stands"]}
    assert stands[13] == ('case "a gift card shows its balance"', None)


def test_a_case_of_a_class_inside_a_journey_is_the_journeys():
    source = ('@journey("J", who="a", wants="b", now="c")\nclass TestJ:\n    @narrative("N")\n    class TestN:\n'
              '        @titled("pays")\n        def test_x(self, page):\n            screen(page, "till", why="d")\n')

    [answer] = read(("t.py", source))

    assert [(test["title"], test["journey"]) for test in answer["tests"]] == [("pays", "J")]
    assert [screen["id"] for screen in answer["journeys"][0]["screens"]] == ["till"]


@pytest.mark.parametrize("source, said", [
    ('@planned_case("a", "b", "c")\ndef test_x():\n    pass\n',
     't.py:1 — @planned_case stands on a test of a class under @journey("<name>", …)'),
    ('@journey("J", who="a", wants="b", now="c")\nclass TestJ:\n    @planned_case("a", "b")\n    def test_x(self):\n'
     '        pass\n', "t.py:3 — @planned_case(feature, screen, title) takes three strings"),
    ('@journey("J", who="a", wants="b", now="c")\nclass TestJ:\n    @planned_case("a", "b", "c")\n'
     '    def test_x(self):\n        assert True\n', "t.py:3 — @planned_case stands on a test with an empty body"),
    ('@journey("J", who="a", wants="b", now="c")\nclass TestJ:\n    @planned_case("a", "b", "c")\n    @titled("c")\n'
     '    def test_x(self):\n        pass\n', "t.py:3 — @planned_case stands on a test with an empty body"),
    ('@journey("J", who="a", wants="b", now="c")\nclass TestJ:\n    @planned_case("a", "b", "c")\n'
     '    def check_x(self):\n        pass\n', "t.py:3 — @planned_case stands on a test function"),
])
def test_a_planned_case_that_does_not_have_the_shape_is_refused_with_its_line(source, said):
    done = run_stack("titles", stdin=json.dumps([{"file": "t.py", "text": source}]))

    assert done.returncode == 1 and done.stdout == ""
    assert f"comprehension-titles: {said}" in done.stderr


def test_a_journey_is_listed_with_the_screens_its_cases_reach_and_those_a_feature_adds():
    source = textwrap.dedent('''
        FEATURE = "gift-cards"
        BASKET = "basket"


        @journey("Fill a basket!", who="A customer", wants="Their "
                 "articles", now="2026-01-15T10:00:00Z")
        @planned_screen(FEATURE, "card", from_screen="basket", by="…", what="…", mockup="…")
        @planned_screen("loyalty", "receipt", from_screen="card", by="…", what="…", mockup="…")
        class TestFillABasket:
            def test_adds_an_article(self, page):
                screen(page, BASKET, why="The basket opens empty.")
                screen(page, "receipt", why="The basket is paid.")
                page.screen("no screen of a journey")

            def test_empties_it(self, page):
                screen(page, "basket", why="Nothing is left.")
    ''').lstrip("\n")

    [answer, plain] = read(("tests/test_basket.py", source), ("tests/test_plain.py", "def test_x():\n    screen()\n"))

    assert answer["journeys"] == [{
        "name": "Fill a basket!", "slug": "fill-a-basket", "who": "A customer", "wants": "Their articles",
        "file": "tests/test_basket.py", "line": 5, "column": 2,
        "screens": [{"id": "card", "line": 7, "visits": 0, "plannedBy": "gift-cards"},
                    # Once a case reaches a planned screen, the journey has it.
                    {"id": "receipt", "line": 12, "visits": 1},
                    {"id": "basket", "line": 11, "visits": 2}]}]
    # `screen` is anybody's name in a file that declares no journey.
    assert plain["journeys"] == []


JOURNEY = '@journey("J", who="a", wants="b", now="c")\nclass TestJ:\n    def test_x(self, page):\n        '


@pytest.mark.parametrize("source, said", [
    (f"{JOURNEY}screen(page, name(), why=\"d\")\n", "t.py:4 — screen(…) names its screen by a string"),
    (f"{JOURNEY}pass\n\ndef reach(page):\n    screen(page, \"d\", why=\"e\")\n",
     't.py:7 — screen(…) stands in a class under @journey("<name>", …)'),
])
def test_a_screen_missing_from_its_journey_is_refused_with_its_line(source, said):
    done = run_stack("titles", stdin=json.dumps([{"file": "t.py", "text": source}]))

    assert done.returncode == 1 and done.stdout == ""
    assert f"comprehension-titles: {said}" in done.stderr
