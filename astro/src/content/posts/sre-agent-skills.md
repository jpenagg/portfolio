---
title: SRE Agent Skills
description: Composable multi-harness SRE plugin with /sre-mode routing, 19 skills, 14 playbooks, and read-only parallel collectors.
date: "2026-10-20"
category: Reliability
---

SRE Agent Skills is a composable multi-harness plugin for evidence-first SRE and infrastructure work. It ships plugin manifests (`plugin.json`, `.cursor-plugin/plugin.json`, and `.claude-plugin/plugin.json`) for Antigravity, Cursor, and Claude Code, and each skill also works as a standalone symlink.

## How `/sre-mode` works

[`/sre-mode`](https://github.com/jpenagg/sre-agent-skills/blob/main/skills/sre-mode/SKILL.md) routes tasks to 14 playbooks, discovers available CLIs and MCP connectors once per session, and chains workflows such as `investigate` into `postmortem` into `oncall-handoff`.

Diagnostic lanes delegate to a dedicated read-only parallel collector ([`sre-collector`](https://github.com/jpenagg/sre-agent-skills/blob/main/agents/sre-collector.md)) governed by a shared [worker contract](https://github.com/jpenagg/sre-agent-skills/blob/main/skills/sre-mode/worker-contract.md). Every workflow defaults to read-only access, keeps security findings local, calls out gaps that could not be verified, and pauses for approval before live mutations.

## Operational playbooks

The plugin includes 12 read-only operational workflows under [`skills/`](https://github.com/jpenagg/sre-agent-skills/tree/main/skills).

- [**investigate**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/investigate). Gather incident evidence, build a UTC timeline, and rank possible causes.
- [**postmortem**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/postmortem). Rebuild an incident timeline from system and human records, test the team's narrative against data, and draft a blameless review.
- [**oncall-handoff**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/oncall-handoff). Summarize a completed shift from live system state, paging history, active silences, and workarounds.
- [**alert-audit**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/alert-audit). Compare alert definitions with firing and response history, backtest proposed threshold changes, and flag coverage gaps.
- [**prr**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/prr). Run a production readiness review across availability, scaling, dependencies, durability, deploy safety, observability, and operability.
- [**drift**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/drift). Diff IaC and GitOps definitions against live cloud and cluster state, trace drift origins, and flag revert hazards before applying.
- [**harden**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/harden). Run a passive security audit across network, IAM, Kubernetes, images, secrets, IaC, and CI/CD.
- [**right-size**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/right-size). Compare p95, p99, and peak resource usage against provisioned capacity and coupled limits.
- [**cost-spike**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/cost-spike). Triage sudden billing or usage anomalies such as NAT transfer, log floods, retry storms, or leftover scale-ups.
- [**explain-infra**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/explain-infra). Trace how traffic, data, and auth flow across IaC and live state, explain why from git history, and render a Mermaid diagram.
- [**runbook-verify**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/runbook-verify). Audit alert-linked runbooks passively against live state, dashboards, CLI flags, and GitOps pipelines before an incident.
- [**status-update**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/status-update). Draft plain-English internal, executive, or customer-safe incident updates from verified telemetry.

## Gated change playbooks

Two change playbooks live under [`skills/sre-mode/playbooks/`](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/sre-mode/playbooks) and pause before any push or live apply.

- [**infra-change**](https://github.com/jpenagg/sre-agent-skills/blob/main/skills/sre-mode/playbooks/infra-change.md). Turn accepted findings into minimal, validated IaC pull requests on a local branch with drift checks, blast-radius proof, and a rollback plan.
- [**migration**](https://github.com/jpenagg/sre-agent-skills/blob/main/skills/sre-mode/playbooks/migration.md). Plan staged, verifiable infrastructure migrations with rollback gates at each boundary.

## Companion skills and shared principles

Six companion skills support `/sre-mode` playbooks or run on their own.

- [**setup-sre**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/setup-sre). Detect local CLIs, MCPs, production boundaries, and model roles once into a local rule.
- [**figure-it-out**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/figure-it-out). Design an auditable phased workflow when no bundled playbook fits.
- [**blast-radius**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/blast-radius). Evaluate change impact by checking the core safety assumption on an L1 to L5 evidence confidence scale.
- [**interrogate**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/interrogate). Run adversarial or multi-model falsification where only evidence-backed objections survive.
- [**evidence-log**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/evidence-log). Maintain an append-only UTC TSV trail of queries, observations, and decisions across long investigations.
- [**encode-guardrail**](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/encode-guardrail). Turn recurring incident or audit lessons into platform defaults, OPA or Kyverno policies, CI checks, or backtested alerts.

All 19 skills draw on [11 shared SRE principles](https://github.com/jpenagg/sre-agent-skills/tree/main/skills/sre-mode/principles) and four on-demand [provider references](https://github.com/jpenagg/sre-agent-skills/tree/main/references) covering AWS, Kubernetes, IaC and GitOps, and observability. Automated CI checks validate manifests, frontmatter, router sync, and links on every change.

## Credits

The `/sre-mode` router, playbook dispatch, shared principles index, and worker-contract architecture were inspired by Lauren Tan ([`@poteto`](https://github.com/poteto)) and [`pstack`](https://github.com/cursor/plugins/tree/main/pstack), written from scratch for read-only, evidence-first SRE and infrastructure work.

The full workflows and setup instructions are on GitHub.

[**View SRE Agent Skills on GitHub ↗**](https://github.com/jpenagg/sre-agent-skills)
