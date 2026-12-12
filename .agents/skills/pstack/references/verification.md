# Create and maintain app verification

Adapted from pstack's verification generator and maintenance workflow. Use the host's Skill Creator for supported packaging; for Codex, prefer a repository-local `.agents/skills/verify-<app>/SKILL.md`.

Inspect the app, launch commands, auth, safe fixtures, existing tests/harness, and user surface. Ask only for missing information that cannot be observed. Confirm the baseline builds and starts, or report the blocker. Never invent selectors or successful commands.

Write the skill for a future agent with no prior context:

- **Launch:** exact commands, dependencies, migrations/seeds, isolated ports/data/profiles, build identity, owned process IDs, and a readiness check that means usable.
- **Doctor:** read-only checks of version, readiness, ownership and auth before driving a questionable instance.
- **Drive:** real selectors, commands or requests for the primary user surface, using the existing harness and current host browser rules.
- **Evidence:** capture the action, observable outcome, and relevant file/database/network side effects. Exercise the real entry point; mocks belong only at established external boundaries. Observe what a dry run actually does. Use safe fixtures and keep external mutations within authorization.
- **Cleanup:** on success and failure, stop only processes the run owns and remove only its scratch state. Preserve evidence outside cleanup targets. Do not kill by process name or reuse an unsafe shared instance.
- **Helpers:** show exact invocations and exercise any shipped scripts.

Seed a feature index and a few important journeys grounded in real routes/commands. Each journey records prerequisites, user entry points, driving actions, expected end states, and gotchas. Report missing preconditions instead of weakening the journey to pass.

Run launch, doctor, one complete mapped feature, evidence capture and cleanup. Confirm evidence survives teardown. Until this run succeeds, label the generated skill a draft; leave other journeys explicitly unverified. A stand-in environment proves only that environment; list target-only setup still untested.

When maintaining a map, compare it with source and live behavior; exercise each feature you claim covered. Separate documentation drift, harness failure and product regression. Retry only with a concrete reason, clean up failed attempts, and re-drive after fixing the harness. Preserve untested gaps and do not claim complete coverage from one convenient route.
