from unittest import TestCase
from unittest.mock import MagicMock

from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.constants.units import u
from efootprint.core.hardware.hardware_base import InsufficientCapacityError


class TestInsufficientCapacityError(TestCase):
    def make_error(self, available, requested, **kwargs):
        overloaded = MagicMock()
        overloaded.name = "Test object"
        return InsufficientCapacityError(
            overloaded, "RAM", SourceValue(available * u.GB_ram), SourceValue(requested * u.GB_ram), **kwargs)

    def test_message_has_no_suffix_by_default(self):
        error = self.make_error(8, 10)
        self.assertIn("has available RAM capacity of 8 gigabyte_ram but is asked for 10 gigabyte_ram", str(error))
        self.assertNotIn("busiest hour", str(error))
        self.assertIsNone(error.scope)

    def test_message_with_busiest_hour_scope(self):
        error = self.make_error(8, 10, scope="busiest_hour")
        self.assertIn("but is asked for 10 gigabyte_ram in its busiest hour", str(error))
        self.assertEqual("busiest_hour", error.scope)

    def test_float_artifact_is_not_shown(self):
        error = self.make_error(89.6, 129.00000000000003)
        self.assertIn("89.6 gigabyte_ram but is asked for 129 gigabyte_ram", str(error))
        self.assertNotIn("129.00000000000003", str(error))

    def test_format_magnitude_boundaries(self):
        cases = {
            1000: "1000 gigabyte_ram",
            2500: "2500 gigabyte_ram",
            0.0001: "1.00e-04 gigabyte_ram",
            0.00001: "1.00e-05 gigabyte_ram",
            99.95: "100 gigabyte_ram",
            129.5: "130 gigabyte_ram",
            0: "0 gigabyte_ram",
        }
        for magnitude, expected in cases.items():
            with self.subTest(magnitude=magnitude):
                self.assertEqual(expected, InsufficientCapacityError._format(SourceValue(magnitude * u.GB_ram)))

    def test_format_sign_and_special_values(self):
        cases = {
            -2500: "-2500 gigabyte_ram",
            -2.5: "-2.5 gigabyte_ram",
            -0.0: "0 gigabyte_ram",
            float("nan"): "nan gigabyte_ram",
            float("inf"): "inf gigabyte_ram",
            float("-inf"): "-inf gigabyte_ram",
        }
        for magnitude, expected in cases.items():
            with self.subTest(magnitude=magnitude):
                self.assertEqual(expected, InsufficientCapacityError._format(SourceValue(magnitude * u.GB_ram)))

    def test_format_range_boundaries(self):
        # 1e-3 is inside the fixed-point range, 1e9 is outside it.
        cases = {
            1e-3: "0.001 gigabyte_ram",
            0.0009999: "1.00e-03 gigabyte_ram",
            999999999: "999999999 gigabyte_ram",
            1e9: "1.00e+09 gigabyte_ram",
        }
        for magnitude, expected in cases.items():
            with self.subTest(magnitude=magnitude):
                self.assertEqual(expected, InsufficientCapacityError._format(SourceValue(magnitude * u.GB_ram)))

    def test_formatting_only_changes_the_message(self):
        available = SourceValue(89.6 * u.GB_ram)
        requested = SourceValue(129.00000000000003 * u.GB_ram)
        overloaded = MagicMock()
        overloaded.name = "Test object"
        error = InsufficientCapacityError(overloaded, "RAM", available, requested)
        self.assertIs(available, error.available_capacity)
        self.assertIs(requested, error.requested_capacity)
        self.assertEqual(129.00000000000003, error.requested_capacity.value.magnitude)
        self.assertEqual(u.GB_ram, error.requested_capacity.value.units)
