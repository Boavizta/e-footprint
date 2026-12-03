from copy import deepcopy, copy
from typing import Literal

import numpy as np
from pint import Quantity
from efootprint.abstract_modeling_classes.explainable_recurrent_quantities import ExplainableRecurrentQuantities
from efootprint.abstract_modeling_classes.explainable_object_base_class import Source, ExplainableObject


@ExplainableObject.register_subclass(
    lambda d: "form_inputs" in d and "constant_value" in d["form_inputs"] and "constant_unit" in d["form_inputs"]
)
class ExplainableRecurrentQuantitiesFromConstant(ExplainableRecurrentQuantities):
    """
    ExplainableRecurrentQuantities generated from a single constant value repeated 168 times.

    Stores the constant value in JSON so it can be edited later.
    Builds the 168-element array during construction.
    """

    param_descriptions = {
        "form_inputs": {
            "constant_value": "Numeric value repeated for all 168 hours of the week.",
            "constant_unit": "Pint unit string for the repeated value.",
        },
        "label": "Human-readable label for the quantity and its calculation graph.",
        "left_parent": "Optional left operand in the explanation of a derived value.",
        "right_parent": "Optional right operand in the explanation of a derived value.",
        "operator": "Operation relating the parent values in the explanation.",
        "source": "Optional Source recording where the input data came from.",
        "confidence": "Optional qualitative confidence, chosen from low, medium or high.",
        "comment": "Optional explanation of assumptions or data limitations.",
    }

    @classmethod
    def from_json_dict(cls, d):
        return cls(form_inputs=d["form_inputs"], label=d["label"])

    def __init__(
        self,
        form_inputs: dict,
        label: str = "no label",
        left_parent=None,
        right_parent=None,
        operator: str = None,
        source: Source = None,
        confidence: Literal["low", "medium", "high"] | None = None,
        comment: str = None,
    ):
        self.form_inputs = form_inputs

        super().__init__(
            value=self._compute_recurrent_values(),
            label=label,
            left_parent=left_parent,
            right_parent=right_parent,
            operator=operator,
            source=source,
            confidence=confidence,
            comment=comment,
        )

    @property
    def form_inputs_for_display(self):
        """The constant parameter the user entered, as an ordered ``{label: value}`` of human-readable
        strings — surfacing the value + unit that shaped this weekly pattern (e.g. in a model comparison)
        instead of the computed 168-value array. Mirrors the hourly form-input class's read surface."""
        from efootprint.utils.display import format_display_number

        try:
            value = format_display_number(float(self.form_inputs.get("constant_value")))
        except (TypeError, ValueError):
            value = str(self.form_inputs.get("constant_value"))
        return {"constant value": f"{value} {self.form_inputs.get('constant_unit')}"}

    def _compute_recurrent_values(self) -> Quantity:
        """Generate 168-element array (7 days * 24 hours) with constant value."""
        recurrent_array = np.array([float(self.form_inputs["constant_value"])] * 168, dtype=np.float32)
        return Quantity(recurrent_array, self.form_inputs["constant_unit"])

    def __eq__(self, other):
        """Compare the exact authoring model, not only its computed week."""
        return type(other) is type(self) and self.form_inputs == other.form_inputs

    def to_json(self, with_formula=False):
        """Save constant value to JSON (no need to save recurring_values since constant is already compressed)."""
        output_dict = {"form_inputs": self.form_inputs}

        # Add parent class metadata (label, source, etc.)
        output_dict.update(ExplainableObject.to_json(self, with_formula))

        return output_dict

    def __copy__(self):
        return ExplainableRecurrentQuantitiesFromConstant(
            form_inputs=deepcopy(self.form_inputs),
            label=copy(self.label),
            source=copy(self.source),
            confidence=self.confidence,
            comment=self.comment,
        )
