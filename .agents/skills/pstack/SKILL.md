---
name: pstack
description: Apply the pstack coding workflow when designing, implementing, debugging, refactoring, or reviewing code. Connect architecture decisions to verifiable changes and real behavior evidence. Excludes unrelated non-coding tasks.
---

# Pstack for Codex and T3

Use this workflow for coding tasks, scaled to the change. Follow the current user request, repository instructions, and host tool schemas. This is a local adaptation, not the Cursor plugin runtime.

## Understand and shape

Read the applicable repository instructions and inspect the working tree. Preserve unrelated work. Establish the requested behavior, affected callers, state ownership, and available validation before editing. Use an installed investigation skill when understanding a subsystem is substantial work.

For a nontrivial design, sketch two plausible type/API/module shapes and choose the one with clear state ownership and simple caller contracts. Explain meaningful tradeoffs briefly. Reconsider the shape when workarounds repeat. A small correction needs only the reasoning relevant to that correction.

## Implement and prove

Choose a breakdown that fits this task; there is no standing serial-subtask or report-between-subtasks rule. For migrations and broad edits, establish a baseline and use units whose outcomes can be checked before compounding dependent changes. Independent work can proceed together when appropriate.

Run checks appropriate to the change and inspect the actual resulting artifact. For behavior changes, exercise the real user-facing path when feasible; a successful build alone does not prove behavior. For bug fixes, demonstrate the baseline failure and corrected outcome when feasible. Distinguish observed results, static concerns, and unverified assumptions. Report blockers precisely; do not call unrun behavior verified.

Use the repository's existing verification harness first. When a project needs a reusable app-driving skill, read [verification.md](references/verification.md) and use Skill Creator if available. Create app-specific skills only within the authorized repository and task scope. Do not generate one for every small edit.

## Review and finish

Inspect the diff and relevant side effects after checks pass. Use [review.md](references/review.md) for requested or warranted independent/adversarial review. Delegation requires authorization under the current session and host rules; this skill does not authorize a delegate for every task. Without it, perform a self-review and label that accurately.

Fix accepted findings, rerun affected checks, and obtain a fresh independent review after material fixes when that review is authorized. Report what changed, what was actually tested, remaining limits, and review status. Finish the authorized request without an unnecessary permission checkpoint.

## Host boundaries

Use available host skills/tools rather than upstream Cursor Task fields, model slugs, or slash commands. Preserve requested model/settings; resolve provider capabilities before T3 delegation and never silently fall back. Do not export a repository's local conventions to other repositories.

This workflow does not itself authorize PR publication, messages, deployment, monitors, or global configuration changes. Do not automatically install dependencies from upstream instruction links. No council is implied by a single independent reviewer; use council only when requested/authorized and its actual provider requirements are met.

Provenance: [provenance.json](provenance.json) records the pinned upstream inputs and local changes. Retain [LICENSE](LICENSE) with copies and substantial derivatives.
