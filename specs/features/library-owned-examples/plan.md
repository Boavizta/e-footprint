# Library-owned examples

The library's side of the feature: two scenarios join the how-to catalogue, and the pages that
list or reuse the catalogue follow. The interface's side is planned in its own repository.

## #downloaded-links

Kind: refactoring

Give every relative page link in a downloaded presentation its public address by one rule, instead of a list of page names.

The feature depends on it: the new guides link pages the list lacks, and a page missing from it
leaves a broken link in the downloads without failing. On the six current presentations the rule
gives exactly today's links. Adding the new names was refused: each guide would extend the list
again.

## #chatbot-guide

Package the AI chatbot as a how-to scenario whose guide teaches calls to a hosted language model and compares their footprint with the web application's.

It is a how-to, not a tutorial, under its current id, which the interface's links use. Comparing
jobs puts both sides on one basis: each job carries its servers, storage and network, and the
user's laptop stays out. Comparing servers alone would leave the web application's network out.

Changed: **Track the chatbot model and reading as package files.** The approved registry entry named both artifacts. The delivery now records `ai_chatbot.json`, copied from the interface, and `ai_chatbot.md`, generated from the guide source, as files added by this piece → code ai_chatbot.json; code ai_chatbot.md; commit 2c16f312

## #video-guide

Package the GenAI marketing video as a how-to scenario whose guide teaches clip generation, repeated jobs, a step with no job and a third party's server.

The id stays, as for the chatbot. The CDN's small share comes from its `serverless` type: switched
to autoscaling, the model counts one whole server and one whole storage unit, and its total goes
from 10.2 to 40.0 kg. The prose says so.

Confirmed: **Reword the comment on the upload's duration to credit the CDN's serverless type; nothing else in the model changes.**

Changed: **Track the video model and reading as package files.** The approved registry entry named both artifacts. The delivery now records `genai_video.json`, copied from the interface with the approved comment edit, and `genai_video.md`, generated from the guide source, as files added by this piece → code genai_video.json; code genai_video.md; commit e5f854de

Changed: **Title the model comparison for the whole catalogue.** The existing case keeps its assertions and owns `same-models`. Its title describes the comparison against the packaged models for every registered example → test "Packaged inputs match construction and the original model after full tutorial runs with and without plots"; affects #video-guide "with and without plots"; commit e5f854de; commit 3253c772

Changed: **Check both guides’ summaries in the existing notebook and Python execution test.** The approved source steps print the period total and the named activity groups. The execution test now checks their order so a missing summary fails even when the scenario still runs and builds the same model → affects #chatbot-guide "Print the period total"; affects #video-guide "Print the period total"; commit 35e1106d

## #find-the-guides

Link the two guides from the site's navigation and home page, and the chatbot guide from the machine-learning guide.

The machine-learning change is marked at its registry entry: every comment in a registered
source is published, and marking the source would change its committed notebooks. Its source,
reading and notebooks change together, through conversion. The new sources can hold their marks
because nothing converts them until they are registered.

Changed: **Record the machine-learning source and generated reading as changed files.** The approved change was marked at the registry entry to keep planning text out of the published guide. The link lives in the guide’s source, and conversion carries it into the packaged reading → code machine_learning_workflow.py; code machine_learning_workflow.md; commit 7aa4ce3b

## #guide-copies

Kind: refactoring

Remove the handwritten-pages copies of the machine-learning and streaming guides.

The feature does not depend on it. Both copies match the packaged readings, and the site build
overwrites them, so #find-the-guides would leave the first one stale. Agent guidance, not yet
approved, marks that copy to move into the package. The packaged reading already does this, so
its mark goes too.

## #reference-examples

Take the reference examples of the six EcoLogits classes from the two scenarios, and drop the supplements that stood in for them.

The catalogue already comes before the supplements, so registering the scenarios makes the API
supplements unused. The six reference pages then show a real model and link to its guide: the
chatbot's for text generation, the video's for video.

Changed: **Title the reference coverage test for the expected classes.** The same assertions require one example object per expected class → test "Scenario objects and explicit supplements preserve every currently documented class"; affects #reference-examples "cover each expected reference class exactly once"; commit 7c0f078a

## The interface's files are the reference

For #chatbot-guide and #video-guide, each packaged model file starts as the interface's file, not
as the new source's output. Only its library version changes, and the upload's comment if that is
confirmed. The new source must then regenerate that file, which is how **same-models** is held. A
fresh build of each interface script gives its current file, apart from the version.

The scripts' code comments become the guides' prose. A `comment=` on a value belongs to the model
and stays, except as #video-guide asks. Git ignores `*.json`, so both files are force-added.

## The interface until its own plan lands

Once #chatbot-guide and #video-guide land, an interface running on this checkout shows both cards
twice: it lists its own examples, then every how-to example of the library. It must not be
released on this library version before its companion plan is delivered.

That plan lists each example once and loads every model from the library, Industrial IoT included.
It keeps each card's name, description, icon and concept chips. Its three model files, its build
script and its scenario scripts go. One of those scripts, the e-commerce one, already imports a
function the library no longer has.

## Delivery

- **presentation-links** (easy) #downloaded-links — The new guides use page names outside the existing list. The link test checks those destinations and the conversion freshness test checks that the six current presentations still match their committed artifacts.
- **package-the-scenarios** #chatbot-guide #video-guide — The model comparison takes both registrations and is retitled with the video. The interface release on this library version waits for the companion delivery to remove duplicate cards.
- **publish-and-cross-link** (easy) #guide-copies #find-the-guides #reference-examples — Remove the handwritten copies before editing the machine-learning guide to avoid a stale copy. The reference-page test checks the guide destinations for all six EcoLogits classes.
