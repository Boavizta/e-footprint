# Agent guidance

The library ships a guide for coding agents and a command that prints it, so that an agent
models with the installed version from one instruction of its user.

## Problem

A coding agent asked to model a system with the library gets there, but by reading the package.
Three agents were each given a brief, the published package and nothing else. All three produced a
model that ran, after reading 12 to 23 source files, around 2,000 lines, before writing a line of
their own. The worked example that unlocked every run sits in a folder they found only by listing
every file, and the descriptions, pitfalls and default values each class carries were found only by
opening its source.

Reading did not give them everything. Some choices gave a wrong number with no error: a cloud
server that draws no power when idle, a carbon intensity that does not follow the country, a year
that is not twelve months, a device whose manufacturing is only partly counted. None of the three
could tell what the interface opens: with or without saved values, one file or two for a
comparison.

Since those runs the package holds what they lacked: two tutorials, an e-commerce web service and
an industrial sensor fleet, and two how-to scenarios, each as a script, a reading and a model file.
Each builds a model step by step, reads its results, and the tutorials compare a variant and export
both for the interface. Nothing tells an agent that they are there, which one fits its case, or
where the reference of a class is. And where a reading points further, it points at the
documentation site, which describes the latest version and not the one installed.

The guidance that exists is a prompt for web chats and a kit for trying the library with one. Both
live in the repository, not in the package, and point at the documentation and the code of the
latest version.

## The change

**A guide in the package.** `python -m efootprint.agent_guide` prints it. It is intended to be
read whole at the start of a task, written as documentation of the library, and it matches the
installed version because it is installed with it. It holds what belongs to no single class:

- why the library exists, what it models, and the methodology of coarse modeling, refinement and
  comparison;
- a workflow with the user: establish boundaries and scale, ask about consequential assumptions
  and the model used for AI workloads, and agree on an overview before writing code;
- the core distinction between web and edge modeling and how their objects fit together;
- the e-commerce tutorial, whole: a web service built layer by layer, its results read, a variant
  compared, and both exported for the interface;
- what builders provide beyond the underlying objects, and which assumptions remain to check;
- the conventions every class shares: values with a unit and a source, defaults, countries and
  usage volumes; prefer timeseries builders that retain form inputs so the interface can edit
  them, and explain the viewable-but-not-editable tradeoff before using custom arrays;
- the Industrial IoT tutorial for a model with a fleet of devices, and the how-to guides, each by
  title with the command that prints it; commands to inspect a class's inputs, defaults, allowed
  values, pitfalls, interactions and computed attributes; the other examples, discoverable when
  needed;
- enough context on lazy calculation, dependency tracking and recomputation to model through the
  public API without reading the reactive engine, unless investigating a suspected bug;
- how to prepare a bug report for the library's repository: a minimal reproducing script, the
  installed version, expected and actual behavior, and an explanation supported by the evidence;
  suggest submitting the report, leaving submission to the user;
- how to read the results: where the totals are, the scale and uncertainty of the emissions,
  dominant contributors and possible oversized servers;
- the output for the interface: one JSON file containing a single system, or one comparison JSON
  file containing the reference system first and the compared system second, preserving the
  identities of corresponding objects; how to save calculated values when needed.

The tutorial already teaches several of these while it builds its model: values with their unit
and source, defaults, countries, volumes, reading results, comparing a variant, exporting. The
guide says each thing once. What the tutorial explains is read there, and the rest of the guide
adds only what it leaves out.

All substantive guidance has its source of truth in the documentation. The guide assembles
pages or sections of it, the tutorial included; object semantics remain in the class metadata from
which the reference is generated. A documentation page on modeling with an AI agent owns the
workflow with the user and what to tell them about timeseries the interface cannot edit. Missing
explanations are added to their owning documentation rather than written only for the guide. There
are no independently maintained agent summaries or agent-only advice. Only selection, reading
order, minimal transitions and presentation of lookup links are specific to the assembly.
Exhaustive class references, the fleet tutorial and specialized recipes remain available through
lookups.

Around 10,000 tokens is a starting allowance, not a hard ceiling. More is appropriate when it
helps prevent modeling mistakes or further exploration. Coverage and a useful reading order take
priority over compression; repeated explanations and unrelated detail do not belong in the guide.

**The same command looks things up.** Each lookup prints text, and says how to reach what it
refers to:

- `python -m efootprint.agent_guide Server` prints the reference of a class: what it is, each
  input with its description, its default and its allowed values, its pitfalls, how it interacts
  with other classes, and what it computes. It is what the documentation site shows for that class.
  It ends with the example models that build the class: first those whose reading explains it,
  then those that only use it, each with the command that prints its reading.
- `python -m efootprint.agent_guide web_vs_edge` prints a topic: a tutorial, a how-to guide or an
  explanation page of the documentation site. These pages ship in the package. A tutorial or a
  how-to guide that builds a model prints as its reading: the prose and the code of the site's
  page, without the plots and the outputs of its run.
- `python -m efootprint.agent_guide examples` lists the example models that ship in the package,
  each with what it shows, the classes it builds, the command that prints its reading, and where
  its script and its model file are on the user's machine.

**The user's side shrinks to two lines.** The README, which is also the package's page on PyPI,
gives them to paste into the instruction file of an agent: install the library, run the command and
follow what it prints before writing a model. It also tells an agent reading it to run the command.

**The guide is a page of the documentation site**, with the text the command prints.

**The earlier prompt and kit leave the repository.** What they taught is in the owning
documentation or class reference, reused by the guide.

**What the trial runs tripped on is fixed or said.**

- The choices that gave a wrong number silently are pitfalls in the reference of their class.
- Building a model no longer logs a line about a class the model does not use.
- A plain number given where a value with a unit is expected is refused with a message that says
  what to pass.
- Building a second system on the objects of a first is refused with a message that says to
  duplicate the system.
- The usage volume's documentation no longer lists an input that nothing reads.
- The links of the README work from the package's page.

## Behavioral requirements

- **one-text-per-explanation** Every substantive explanation in the guide is drawn from its
  canonical documentation source, including generated class references and the tutorial, with the
  same wording apart from presentation and lookup links.
- **examples-run** Every code example the command prints runs as written on the installed
  library, with the optional groups and the network access its own text says it needs.
- **core-install-is-enough** Every form of the command works on the core install, without the
  optional groups and without network access.
- **every-class-answers** The command prints a reference for every modeling class of the library.
- **unknown-name-helps** An unknown name is answered with the names that exist, close ones first,
  not with a traceback.
- **references-resolve** Where the output refers to a class, a topic or a tutorial, it prints the
  command that looks it up, and that command answers. Nothing the command can print is reached
  through a link to the documentation site.
- **one-text-per-class** The reference the command prints for a class and the page the
  documentation site shows for it carry the same descriptions, defaults, allowed values and
  pitfalls.
- **one-text-per-topic** A topic the command prints is the page the documentation site shows; for
  a tutorial or a how-to guide that builds a model, the same prose and code without the plots and
  the outputs.
- **one-guide** The guide on the documentation site is the text the command prints.
- **every-example-listed** `examples` lists every example model of the package, with paths that
  exist on the machine it runs on.
- **examples-by-class** The classes the command gives for an example are the classes of its model
  file, and the examples it gives for a class are those whose model file has that class. An example
  registered in the package appears in both without any other change.
- **quiet-build** Building and exporting a model that uses no cloud server from Boavizta logs
  nothing about that class.
- **number-needs-a-unit** Giving a plain number where a value with a unit is expected fails with a
  message naming the input and what to pass.
- **second-system-says-duplicate** Building a second system on the objects of a first fails with a
  message that says to duplicate the system.
- **readme-links-resolve** Every link of the README resolves from the package's page on PyPI.

## Not doing

- An interface walkthrough. The guide covers timeseries editability and the files the interface
  opens, where these affect modeling and delivery.
- New default values for the cloud server from Boavizta. Its idle power and its carbon intensity
  are said as pitfalls; changing them is a modeling decision of its own.
- A change of what the export writes. The guide says when and how to save calculated values
  before exporting.
- A model written for the guide alone. The
  [tutorials and how-to scenarios](../../architecture/layers-and-modeling.html#core) are its worked
  examples, as the documentation and the interface use them.
- A new scenario, or a rewrite of an existing one. An explanation a tutorial lacks is added to it.
  The generative-AI examples reach the package through
  [library-owned examples](../library-owned-examples/spec.md), and the guide lists them from there.
  The custom edge hardware the scenarios leave out reaches it through
  [edge hardware guide](../edge-hardware-guide/spec.md).
- The Industrial IoT tutorial inside the default guide. It is one command away, and half of it
  repeats what the e-commerce tutorial teaches.
- The interface's entry for starting from a conversation with an AI agent: `start-from-ai-agent`,
  in the interface.
- A text file at the root of the documentation site for AI assistants to fetch. Chat assistants
  mostly do not fetch one by themselves, and the guide's page is already the address to give them.
- A skill file for agents that load skills. It would save the two lines of the README and no more.
- A server exposing the library as tools. An agent that writes Python does not need a second way
  in.
- Team-organization pages as topics. The library's reason for being belongs in the guide.
- A guide for a web chat that cannot run Python.
