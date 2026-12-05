---
name: opine-feature
description: Design, review, implement, and document substantial Opine features. Use for feature work needing meaningful design decisions beyond a quick change; skip minor tweaks, quick fixes, and behavior-preserving refactors.
---

# Develop a substantial Opine feature

Read [AGENTS.md](../../../AGENTS.md) and follow its sizing rule before starting. Use this sequence for bigger features, not as ceremony for every edit. The five-minute rule is an estimate of implementation effort and design uncertainty, not a stopwatch or a limit on verification. A slow test run or an unexpectedly difficult bug does not by itself make a task a feature.

Small changes and behavior-preserving refactors keep the direct understand, edit, verify path, including any existing cleanup-plan and regression-coverage requirements. If investigation reveals a substantial new behavior or product decision, reassess scope; do not silently turn a fix or refactor into a feature project.

## 1. Understand and design

Read the agreed requirements, relevant feature README and domain documentation, and the existing implementation. Identify the user outcome, non-goals, acceptance criteria, and constraints. Resolve only ambiguities that materially affect the design; otherwise use repository conventions and state assumptions.

Create or update one temporary `docs/plans/<feature>.md` and link it from the relevant entry in [docs/TODO.md](../../../docs/TODO.md). Reuse an existing plan for the same work. Keep it proportional to the feature: record the proposed behavior and decisions needed to implement it, not a transcript or speculative framework.

Cover the applicable parts:

- User journey, UI states, accessibility, and failure/recovery behavior.
- Affected capabilities, public contracts, and file ownership.
- Server validation, authorization, privacy, transactions, concurrency, and events.
- Schema changes, existing-data preservation, and deployment compatibility.
- Meaningful acceptance tests and documentation destinations.
- Unresolved decisions and the simplest viable alternative where a tradeoff matters.

Mark proposed behavior as proposed. A plan does not expand the user's request or silently override canonical requirements.

## 2. Review the design before implementation

Make a distinct review pass over the plan against the actual code and canonical rules. Check completeness of acceptance criteria, unnecessary scope, simpler alternatives, runtime boundaries, privacy, transaction consistency, migration compatibility, failure paths, and whether the proposed tests can prove the outcome. Apply only relevant checks.

Use an independent reviewer when it materially improves confidence and delegation is available; otherwise review in a separate pass yourself. Give a reviewer the plan, relevant implementation, and source documents, with a bounded read-only task. No particular model or orchestration system is required.

Record actionable findings and their resolution in the plan. Revise before implementation; do not proceed with unresolved correctness or material product decisions. Design review is not an automatic human approval gate: continue within the authorized scope, and ask only when the working agreement requires it. If the user requested design only, deliver the reviewed design and stop before implementation.

## 3. Implement, verify, and review

Implement cohesive slices against the reviewed acceptance criteria, keeping the tree buildable and preserving unrelated work. If implementation reveals a material design change, update and review that part of the plan before continuing; do not restart the entire process for incidental details.

Use [opine-verify](../opine-verify/SKILL.md) for the applicable checks, then [opine-review](../opine-review/SKILL.md) for a distinct implementation review. Fix findings within scope and rerun checks affected by the fixes. Implementation review tests the actual result against the design and canonical behavior; it does not replace the earlier design review or verification.

## 4. Document and close

Update documentation alongside the implementation, then check completeness at closure. Change only documents affected by the feature; link to existing rules instead of copying them.

| What changed                                       | Canonical destination                                                                                                                                                                 |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agreed product scope or acceptance journeys        | [requirements.md](../../../requirements.md), [journeys.md](../../../journeys.md)                                                                                                      |
| Domain behavior                                    | Relevant feature documentation, such as [feedback](../../../docs/feedback.md), [authentication](../../../docs/authentication.md), or [events](../../../docs/events.md)                |
| Module boundaries or public entrypoints            | [Architecture](../../../docs/architecture.md) and the owning feature README                                                                                                           |
| Reusable UI conventions                            | [UI guidance](../../../docs/ui.md)                                                                                                                                                    |
| Test lifecycle or verification procedures          | [Testing](../../../docs/testing.md)                                                                                                                                                   |
| Setup, migrations, deployment, or recovery         | Relevant [development](../../../docs/development.md), [migration](../../../docs/migrations.md), [deployment](../../../docs/deployment.md), or [Render](../../../docs/render.md) guide |
| Implementation status and outstanding verification | [docs/TODO.md](../../../docs/TODO.md)                                                                                                                                                 |

Check each acceptance criterion against evidence. Distinguish implemented, locally verified, and deployed behavior; leave incomplete work and verification gaps explicit. Once implementation is complete and lasting decisions are in canonical docs, remove the temporary plan and its TODO link; Git retains its history. Keep unfinished plans linked with the remaining work stated.

Report the resulting behavior, design/review outcomes, documentation updated, checks performed, and any remaining gaps. This workflow does not grant authority to push, deploy, or modify live data.
