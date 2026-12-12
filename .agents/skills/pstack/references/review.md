# Evidence-based independent review

After relevant checks pass, freeze the actual files/revision. Give a fresh reviewer the raw request, scope, diff/files, environment and check commands. Ask it to seek counterexamples, not endorse the implementation narrative. No edits to the reviewed files while review runs. Review does not require permission to publish or deploy.

Use the model/provider/settings requested in the current task or applicable instructions. On T3, resolve them through `orchestrator_capabilities` before the first `delegate_task` and use its current schema/options. Record the actual executed settings from the host result. An unavailable model is a reported limitation, never a silent substitution. Follow the delegate's returned continuation instructions; do not invent monitoring or polling loops. Each later review/re-check uses a fresh delegate when authorized.

Keep reproduced defects separate from static findings and unknowns. A reproduced defect needs the exact command/action, environment, observed result, expected result, and why it violates the request. Parent reruns the reproducer when feasible before accepting it. Static code/document contradictions can be valid findings without being runtime bugs; anchor them to actual sources and describe how to falsify uncertain claims. No findings is valid. Do not invent scores, repro output or certainty.

The reviewer reports findings and objections without applying fixes. Parent reconciles them, fixes accepted issues, reruns affected checks, and requests fresh review for material changes within the authorized review scope. Preserve unrelated work and record any post-review changes.

Independent same-model review is not multi-provider council. If council is explicitly requested, inspect its requirements and actual enabled providers; disabled providers are unavailable. If unavailable, state that limit and retain only the review the user actually authorized.
