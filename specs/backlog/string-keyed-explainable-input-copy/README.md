# Copying explainable inputs from string-keyed dictionaries

Calling `.copy()` on a `SourceValue` attached to a custom string-keyed
`ExplainableObjectDict` raises `AttributeError`. The built-in input dictionaries checked
during review use modeling objects as keys.

To reproduce, give a custom model an input dictionary containing
`{"weight": SourceValue(1 * u.dimensionless)}`, then call
`model.input_dict["weight"].copy()`. The copy records the original value as its parent.
Resolving that parent's ID reads `key_in_dict.id`, which a string does not have.

Check both `id` and `full_str_tuple_id` when deciding how to represent string-keyed entries.
A regression case should copy an attached scalar, preserve its value and explanation
ancestry, and allow the copy to attach independently. Preserve existing IDs for
modeling-object keys.

Review notes are available with
`git show d5535f76:specs/features/agent-guidance-modeling-recipes/gates.md`.
