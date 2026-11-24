---
layout: ../../layouts/PostLayout.astro
title: SRE Agent Skills
description: Reusable agent workflows for everyday SRE work.
date: "2026-10-20"
category: Reliability
---

I put five recurring SRE workflows into reusable agent skills:

- [**investigate**](https://github.com/jpenagg/sre-agent-skills/tree/main/investigate) — Gather incident evidence, build a timeline, and rank possible causes.
- [**postmortem**](https://github.com/jpenagg/sre-agent-skills/tree/main/postmortem) — Rebuild an incident's timeline from the data, check the team's narrative against it, and draft a blameless review.
- [**alert-audit**](https://github.com/jpenagg/sre-agent-skills/tree/main/alert-audit) — Compare alert definitions with firing and response history to find noisy, broken, and duplicate alerts, plus coverage gaps.
- [**harden**](https://github.com/jpenagg/sre-agent-skills/tree/main/harden) — Review infrastructure security and prioritize findings with remediation guidance.
- [**right-size**](https://github.com/jpenagg/sre-agent-skills/tree/main/right-size) — Compare resource usage with provisioned capacity and recommend sizing changes.

Each skill is a `SKILL.md` file that tells an agent what to check, what evidence to collect, and how to report the results. They use the available tools and data, call out what couldn't be verified, and recommend changes rather than apply them.

The full workflows and setup instructions are on GitHub:

[**View SRE Agent Skills on GitHub ↗**](https://github.com/jpenagg/sre-agent-skills)
