# Library-owned examples — gates

## Standing calls

The library delivery is local. The interface companion delivery has its own approval and verification.

The supervisor ran on GPT-6.2 Sol with high reasoning effort. The implementer-hard role uses GPT-6.1 Sol with high reasoning effort.

## Post-run operations

1. Deliver the companion interface plan before releasing an interface build against this library version. Verify that the picker shows six cards, each once, and that Industrial IoT opens the packaged model from the library tutorial.

   Verdict: pending companion delivery.

## Leads for the global review

- ~~`presentation-links` — check website and download destinations in `docs_sources/doc_utils/modeling_examples.py`.~~ Global review checked all eight presentations. Website links stay relative and downloads use public addresses.
- ~~`package-the-scenarios` — check the six EcoLogits reference destinations in `docs_sources/doc_utils/docs_case.py`.~~ All six resolved to their intended guide in the global review's scratch build.
- ~~`package-the-scenarios` — trace both new guides through site generation in `docs_sources/doc_utils/modeling_examples.py`.~~ The publishing loop executes both registered presentations. The end-of-run build exercises the loop.
- ~~`publish-and-cross-link` — trace recreation of the machine-learning and streaming pages and generation of both new guides in `docs_sources/doc_utils/main.py`.~~ The publishing loop writes the pages after the handwritten sources are copied. The end-of-run build checks the output.
- ~~`publish-and-cross-link` — check reference rendering after removing the web supplement in `docs_sources/doc_utils/docs_case.py`.~~ The scratch build rendered all 45 reference pages and retained all 11 edge supplements.

## End-of-run gate

- Full pytest passed with 1,881 passed and 25 skipped.
- The documentation generator completed with a live Boavizta request, and the strict MkDocs build passed. The two new guides contain their activity summaries. The generated site also contains both guides whose handwritten copies were removed. The generator logged one non-fatal warning about an empty documentation attribute.
- The feature plan check passed with all three lots marked delivered. The local delivery page was regenerated.
- A final whitespace-only cleanup regenerated the chatbot notebooks and scripts. All seven presentation tests, conversion freshness and the full commit range's diff check passed after the cleanup.

## Spend

```text
Usage snapshot: 537 requests · USD API-equivalent (tokens only) · rates 2026-12-01
Known subtotal: 5.5450; unpriced: 65; unattributed: 0
Known tokens: input 1,430,995; cached 53,828,096; write 0; output 99,657
Coverage: 0 source errors; 0 registered intervals missing measurements. Standard mode assumed for 537 requests.
  gate-full: 0.0252 (follow-up 0.0000); 19 requests; gpt-6-luna; effort medium
  implementer: 1.3347 (follow-up 0.1042); 66 requests; gpt-6.1-sol; effort medium
  implementer-easy: 0.2190 (follow-up 0.0000); 141 requests; gpt-6-luna; effort high
  light: 0.0127 (follow-up 0.0000); 2 requests; gpt-6-luna; effort medium
  reviewer: 1.4931 (follow-up 0.5778); 59 requests; gpt-6.1-sol; effort high
  reviewer-global: 0.5750 (follow-up 0.0000); 17 requests; gpt-6.1-sol; effort high
  subagent: 0.0000 (follow-up 0.0000); 65 requests; codex-auto-review; effort low
  supervisor: 1.8854 (follow-up 0.0000); 168 requests; gpt-6.2-sol; effort high
  e-footprint/library-owned-examples run A task 1: 0.4194; attempts 1; active 10.3 min
  e-footprint/library-owned-examples run A task 2: 2.0790; attempts 1; active 14.1 min
  e-footprint/library-owned-examples run A task 3: 0.5483; attempts 1; active 13.7 min
Unassigned-to-task overhead: 2.4983. No inference about completed-task quality or subscription limits.
  Unpriced: codex-auto-review: unknown model (65 requests)
```
