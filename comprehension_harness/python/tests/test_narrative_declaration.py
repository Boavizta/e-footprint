"""What a narrative declares beside its title, the narratives it rides on and its tags, is read from the source; a
recording holds its title alone."""
import json

import pytest

from comprehension_harness.python.tests.conftest import REFERENCE_CALLS, source_index
from comprehension_harness.python.tests.test_collector import run_tests

PROJECT = {
    "comprehension.config.json": '{"cache": "cache", "stack": {"calls": "shop.narrate"}}',
    "pytest.ini": "[pytest]\n",
    "conftest.py": 'pytest_plugins = ["comprehension_harness.python.collector"]\n',
    "shop/narrate.py": REFERENCE_CALLS.read_text(),
}


def scenario_test(options: str) -> str:
    return f'''
        from comprehension_harness.python.declare import narrative
        from shop.scenario import convert

        @narrative("A scenario is converted"{options})
        class TestScenario:
            """The scenario is the pattern for adding another example."""
            def test_converts(self):
                assert convert() == ["construction", "results"]
    '''


@pytest.mark.parametrize("options, declared", (
    ("", {}),
    (', tags=("doc",)', {"tags": ["doc"]}),
    (', tags=("mechanism", "doc")', {"tags": ["mechanism", "doc"]}),
    (', rides_on=("A model is built", "A file is read")', {"ridesOn": ["A model is built", "A file is read"]}),
    (', rides_on=("A model is built",), tags=("doc",)', {"ridesOn": ["A model is built"], "tags": ["doc"]}),
))
def test_rides_and_tags_are_read_from_the_source_and_change_nothing_of_the_run(project, options, declared):
    root = project({
        **PROJECT,
        "shop/scenario.py": '''
            from shop.narrate import event, narrate

            def convert():
                event("The author converts a scenario.")
                narrate("Conversion preserves the source order.")
                return ["construction", "results"]
        ''',
        "checks/test_scenario.py": scenario_test(options),
    })
    found = source_index(root, source="shop/", calls="shop.narrate",
                         declare="comprehension_harness.python.declare")
    assert found.returncode == 0, found.stderr
    narrative = json.loads(found.stdout)["narratives"][0]
    assert {key: narrative[key] for key in ("ridesOn", "tags") if key in narrative} == declared

    run = run_tests(root)
    assert run.returncode == 0, run.stdout + run.stderr
    [story] = json.loads((root / "cache/stories/checks__test_scenario.py.json").read_text())
    assert story["narrative"] == {"title": "A scenario is converted"}
    assert [hit["kind"] for hit in story["hits"]] == ["event", "step"]
    assert story["state"] == "passed"


@pytest.mark.parametrize("options, refused_by_the_decorator", (
    (', tags=("contributor",)', "a narrative's tags are a tuple among"),
    (', tags="doc"', "a narrative's tags are a tuple among"),
    (', rides_on="A model is built"', "rides_on=…) takes a tuple of narrative titles"),
    (', rides_on=("",)', "rides_on=…) takes a tuple of narrative titles"),
    (', scope="doc"', "unexpected keyword argument 'scope'"),
))
def test_what_is_no_ride_and_no_tag_is_refused_by_discovery_and_by_the_decorator(project, options,
                                                                                  refused_by_the_decorator):
    root = project({
        **PROJECT,
        "shop/scenario.py": "def convert():\n    return []\n",
        "checks/test_scenario.py": scenario_test(options),
    })
    found = source_index(root, declare="comprehension_harness.python.declare")
    assert found.returncode != 0
    assert 'beside its title a narrative takes only rides_on=("<title>", …)' in found.stderr

    run = run_tests(root)
    assert run.returncode != 0
    assert refused_by_the_decorator in run.stdout + run.stderr
