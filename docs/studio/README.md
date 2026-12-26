# AgenticEd AI Studio development plans

## ResearchLab local paper writer

Open /studio/researchlab/ and enter one problem statement. Start research
uses the shared [skill workflow](../../.agents/skills/research-paper-writer/references/workflow.json).
The browser model frames the question, reviews evidence, designs a study,
plans validation, drafts the paper and reviews it. A downloadable model
requires a separate click. Unsupported browsers get a research brief.
Search results and completed stages stay in the current tab. After interruption,
choose Resume writing to reuse them. Download before refreshing or changing
the question. Each writing stage has its own three-minute timeout.
The live panel shows elapsed time and progress through six stages. With
promptStreaming, incoming prose appears as an unverified preview. Only
complete stages passing structural checks enter the downloadable draft.
Models with only prompt update the draft after each stage.

External search is off by default. To enable the local preview to contact
Crossref, set STUDIO_CROSSREF=1 before starting preview:studio. Only the
ResearchLab page gains this permission. Checking the search box sends the
displayed query on submission. Up to three abstract excerpts can inform
the draft. Records and AI interpretations require human verification.
With two usable abstracts, ResearchLab automatically checks title-to-abstract
matching by Jaccard similarity. This diagnostic does not evaluate the study
hypothesis. Optional local CSV analysis takes id,baseline,candidate,unit
with unique IDs and independent pairs. Imported results enter the Word draft
only and need provenance review. Download before leaving. Complete model
drafts support editable two-column Word export targeting six pages. Actual
pagination and conference requirements need review. No submission automation.

Status: proposed for maintainer review, 2026-12-02. Documentation only; this does
not authorize product implementation, infrastructure spending or deployment.

## Plans

- [Shared architecture and delivery](IMPLEMENTATION_PLAN.md)
- [ConceptLab](CONCEPTLAB_PLAN.md): understand model behavior through experiments.
- [InferenceLab](INFERENCELAB_PLAN.md): investigate inference engineering trade-offs.
- [Paper2Lab](PAPER2LAB_PLAN.md): read research with evidence and connect it to experiments.
- [InferenceLab assessment and proposed decisions](INFERENCELAB_ASSESSMENT.md) (IL-00, PROPOSED)
- [Implementation tracker](IMPLEMENTATION_TRACKER.md)
- [Architecture decisions](ARCHITECTURE_DECISIONS.md)
- [Protected route inventory](ROUTE_INVENTORY.md)
- [Local preview and regression checks](TESTING.md)
- [Static publishing instructions](PUBLISHING.md)
- [Implemented experiment contracts](EXPERIMENT_REGISTRY.md)
- [ConceptLab release record](CONCEPTLAB_RELEASE.md)

These plans follow workspace AGENTS.md and the
[canonical brief](../AGENTICED_AI_STUDIO_PLAN.md). ST-01 recovered the missing
brief from previously reviewed conversation requirements, explicitly labeled as a
reconstruction. A pointer at its old workspace path avoids conflicting copies.
Workspace AGENTS.md remains authoritative. Scope changes are listed below.

## Current foundation

ST-02 implements the Studio frontend, three lab entry pages, shared contracts and
components, and one functional scores-to-probabilities foundation experiment.
The backend and full lab feature tasks remain separate. See [frontend](../../apps/studio/README.md),
[packages](../../packages/README.md), [backend](../../services/studio/README.md)
and [tests](../../tests/studio/README.md). Run `npm.cmd run check:studio` then
`npm.cmd run preview:studio` to open /studio/ on the local composed preview.
No public deployment has been performed. ConceptLab CL-01 to CL-06 are implemented
on stacked feature branches (feature/cl-06-validation contains all of them); every
automated gate passes, and the scientific review is pending, see
[ConceptLab release record](CONCEPTLAB_RELEASE.md). Next: assign a reviewer,
IL-01, or ST-03/ST-04; private
Paper2Lab work still needs ST-03/ST-04 and its documented decisions.

## How to execute a numbered task

Each plan now contains numbered task cards. Task numbers are local to a file;
stable IDs (for example CL-01) identify them across the project. Milestone IDs
such as C1 or S1 describe outcomes, not executable task numbers.

Example prompts:

> I approve the proposed shared architecture. Do Task 1 in docs/studio/IMPLEMENTATION_PLAN.md.

> Do Task 2 in docs/studio/IMPLEMENTATION_PLAN.md.

> Do Task 1 in docs/studio/CONCEPTLAB_PLAN.md, including its checks and tracker update.

An explicit instruction to execute a task authorizes its described implementation
scope; do not ask again for the same scope. Creating these plans alone does not
authorize implementation. A task does not authorize paid calls, provisioning,
production data changes, public deployment or unrelated next tasks.

Execution protocol for every task:

1. Read applicable AGENTS.md, the source brief, this protocol, the selected task
   and referenced scientific/security requirements. Inspect current code and Git
   state; preserve user changes and existing behavior.
2. Check prerequisites using actual files and test evidence, not status labels
   alone. Reuse existing foundations; do not scaffold duplicate applications.
   If a prerequisite task is missing, identify its exact ID and do independent
   authorized work; do not silently implement a different large task. Ask only
   for a decision that materially blocks the selected task.
3. Record the stable task ID as in progress. Complete the whole card: working
   behavior, content, failure states, appropriate tests and documentation. Avoid
   placeholders that merely resemble the requested feature.
4. Run the listed checks and relevant regression checks, using mock providers.
   Fix task-related failures. Record unavailable environments and unrun checks
   explicitly. Scientific/human release review cannot be self-certified.
5. Update IMPLEMENTATION_TRACKER.md with status, changed files, commands/results,
   decisions, remaining blockers and next eligible task. Use statuses `not started`,
   `in progress`, `blocked`, `implemented; verification pending`, or `complete`.
   Complete means the card's acceptance gates have evidence; do not hide failed
   checks or outstanding required reviews behind a completion label.
6. Report the working result and how to review it. Stop after the selected task;
   do not publish or start subsequent tasks without authorization.

## Product quality baseline

Deliver production-quality workflows in a bounded initial release. No dummy
interactions, fabricated measurements or unsupported research claims. Simulations
are real product features when their math, assumptions and limits are validated.
Preserve existing Academy routes, content, branding, progress and deployment.

## Decisions needing review

1. Approve one repository and the shared foundation described in the delivery plan.
2. Approve the four ConceptLab and five InferenceLab launch experiments.
3. Paper2Lab: approve text-based PDFs and arXiv first; arbitrary open-access hosts,
   reliable structured figure/table/equation extraction and OCR follow separately.
   This narrows the broader source brief and is not yet an accepted requirement.
4. Retain illustrative notebook downloads in Paper2Lab's launch plan because the
   source brief requires them. Deferring them was discussed but not approved.
5. Select hosting, provider/model, retention, launch workload and operating budget.
6. Assign implementation, scientific review and operational owners; no fixed
   release date until those dependencies and staffing are established.

Do not equate website views or browser sessions with unique product learners.
Product measurement should report experiment starts/completions, return journeys
and useful research answers with explicit definitions and privacy boundaries.
