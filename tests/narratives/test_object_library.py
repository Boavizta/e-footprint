"""The narrative of reference hardware kept in a library apart from any model, saved beside the models of a workspace
file and made into another model."""
from comprehension_harness.python.declare import canonical, narrative, planned_test


@narrative("Hardware is kept in a library and reused in another model")
class TestObjectLibrary:
    """A server of one model is added to a library, written with that model to a workspace file, loaded back and made
    into another model. Hardware enters and leaves a library by copy, so the library and the models share no
    object."""

    @canonical(steps=("hardware-library:add", "hardware-library:copy", "hardware-library:beside-models",
                      "hardware-library:save", "hardware-library:load", "hardware-library:make"))
    @planned_test("object-library#library-narrative: a server reused in another model through a workspace file's "
                  "library shares no object with the first or the library [independent-copies]")
    def test_a_server_of_one_model_is_reused_in_another_through_a_library(self):
        pass
