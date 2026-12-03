# Modeling with an AI agent

## Agree on the model before coding

Describe the digital service or fleet, the decision the model should support, and its boundaries.
Agree on which infrastructure, devices and lifecycle phases to include, the modeled period, and the
activities that drive demand. Give the agent the scale of the system, such as yearly transactions,
monthly conversations or deployed device counts, together with growth and usage patterns.

Ask the agent to propose a high-level overview of the system and its important relationships before
writing code. Review that overview together and resolve consequential assumptions. The agent should
ask for missing inputs that could change the decision and record any estimates with their sources and
confidence. For AI workloads, establish which model is used, how many calls and tokens it processes,
and whether it is hosted by a provider or on hardware you operate.

Use the class references to choose modeling objects and inspect their defaults, pitfalls and input
descriptions. Before choosing a categorical input, check its class reference for allowed values and
any other inputs those choices depend on. Iterate on a runnable model and its results. The
[methodology](methodology.md) explains when further detail is worthwhile. The
[e-commerce tutorial](tutorial.md) owns the runnable recipes for comparing alternatives and
exporting model files for the interface.

## Choose timeseries that remain editable

The interface can edit the authoring fields of timeseries builders that preserve `form_inputs`.
`ExplainableHourlyQuantitiesFromFormInputs` describes activity volume and growth.
`ExplainableRecurrentQuantitiesFromConstant` supplies a constant weekly value, and
`ExplainableRecurrentQuantitiesFromWeeklyPattern` describes day profiles with hourly ranges.
Read their input descriptions and check that their supported dynamics fit the scenario.

A custom array can represent a more detailed pattern. Discuss that choice with the user first,
because the interface can display the resulting series while its builder form cannot edit those
custom dynamics. Keep the generation code and assumptions so the array can be regenerated when the
scenario changes.

## Report suspected library bugs

When a result or error appears wrong, reduce it to a minimal runnable example and check the documented
inputs, units and assumptions. Use `.explain()` to inspect the calculation where applicable. Follow
[modeling from Python](modeling_from_python.md) when investigation calls for framework internals.

Ask the agent to draft a report containing the installed e-footprint version, the smallest example,
the observed behavior or traceback, and the expected behavior with its reasoning. Review the report
and decide whether to submit it through the project's bug-report template. The user decides whether
to publish the report.
