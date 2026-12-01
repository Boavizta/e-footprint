# Library-owned examples

Every example model the interface offers is a packaged scenario of the library with a guided page
in the documentation, so that the interface, the documentation and whoever installs the package
read the same examples.

## Problem

The interface's example picker offers six models. Three come from the library: e-commerce,
machine-learning workflow and video streaming. Each of those is built by a guided source that
also gives a page of the documentation, and ships in the package as a reading and a model file.
The other three are the interface's own: the AI chatbot, the GenAI marketing video and a copy of
Industrial IoT. They exist only in the interface's repository, as a construction script and a
model file. What their scripts explain is in comments nobody outside that repository reads.

So the two generative-AI examples, the only worked models of a call to a hosted AI model, are
absent from the documentation and from the package. The documentation's guidance for that case is
one item of the machine-learning guide, naming two classes. Someone modeling in Python, or a
coding agent working from the installed package, has nothing to start from; it is the case one of
the three agent trial briefs asked for.

Industrial IoT exists twice. The library's tutorial builds fifteen sites of fifty grouped sensors;
the interface's copy deploys 750 ungrouped sensors. The tutorial's link to load its scenario in the
interface opens the copy, not the model the reader just built.

## The change

**The AI chatbot and the GenAI marketing video become scenarios of the library**, as its how-to
scenarios are: a guided source that explains each object as it creates it, a how-to page of the
documentation site with the results of its run, and a reading and a model file in the package.
They are the models the interface offers today.

- The chatbot guide teaches how to model calls to a hosted language model: choosing a provider and
  a model, the tokens a call produces, routing between a small and a large model, and reading the
  share of the AI calls against the web application's.
- The video guide teaches generative video: clips by resolution and duration from two providers, a
  job repeated several times in one step, a step that takes user time and no digital service, and
  a third party's server counted only for the share the journey uses.

Each page links to load its scenario in the interface, and the machine-learning guide points at
the chatbot guide where it mentions third-party AI APIs.

**The interface loads every example from the library.** Its picker shows the same six cards, in
the same order, with their names, descriptions, icons and concept chips; the two generative-AI
cards now link to their guide as the others do. The Industrial IoT card loads the model the
tutorial builds. The interface's own construction scripts and model files go.

## Behavioral requirements

- **same-models** The AI chatbot and GenAI marketing video examples load in the interface as the
  models they are today: the same objects, names and input values.

## Not doing

- A change of what the two generative-AI scenarios model, or a new scenario.
- Making them tutorials. The two tutorials stay the complete lessons, with a comparison and an
  export; these are focused guides.
- Moving the picker's icons and concept chips to the library. They are the interface's
  presentation of an example.
- A change of the Industrial IoT tutorial. The interface takes its model as it is.
- Listing the new scenarios in the agent guide. [Agent guidance](../agent-guidance/spec.md) lists
  every example of the package, so it finds them there.
