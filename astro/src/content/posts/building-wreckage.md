---
title: Building Wreckage
description: A single-binary Go CLI for troubleshooting Kubernetes workloads from one terminal screen.
date: "2026-12-12"
category: Reliability
---

<img class="post-logo" src="/static/wreckage-logo.svg" alt="Wreckage logo" width="72" height="72" />

Wreckage is a CLI tool for troubleshooting issues on your Kubernetes cluster. It is a single binary written in Go, with a built-in analysis engine that pulls together different signals onto one screen.

Prometheus and Sentry are great, but having a fast CLI that gives you an overview of issues in your workloads is pretty neat, especially when prod is broken and turnaround matters. I also wanted a tool that keeps AI optional in a space that is already overwhelmed by it.

I built it mostly because I got tired of doing the same repetitive dance every time a pod breaks. You open `k9s` or run `kubectl get pods`, see something in `CrashLoopBackOff`, run `kubectl describe`, grab `--previous` logs, dig up the last ReplicaSet to see what changed in the deploy, then jump over to Prometheus or Tempo to see if anything else is firing. None of those steps are hard, they're just annoying to stitch together when something is actually on fire.

`k9s` is great for browsing a cluster, and Datadog is great if your company is paying for full APM and continuous profiling everywhere. I wanted something smaller in between. Just a read-only terminal view that ignores the 200 healthy pods and shows me what's broken and why.

![Wreckage TUI showing Kubernetes incident signals, Deployment revision diff, and embedded AI prompt](../../assets/wreckage-demo.png)

## How it works

You point Wreckage at a normal kubeconfig (`wrkg -A`). It doesn't require installing anything in your cluster or instrumenting your apps to start.

For any unhealthy or recently restarted pod, it walks back through the owning `Deployment` or `StatefulSet` revisions and diffs the failing spec against the previous one. If a pod got OOMKilled right after someone dropped the memory limit from 512Mi to 256Mi, it flags that at the top. It also checks events around exit code 137 so you don't waste twenty minutes hunting a memory leak when it was actually a failing liveness probe getting the container SIGKILL'd.

You can also plug in other sources via a YAML config file. Right now it has built-in support for Prometheus, Loki, and Tempo, plus a simple `exec` plugin hook. If you have Datadog, Sentry, PagerDuty, or some internal tool, you can write a small script that reads JSON on stdin and prints JSON on stdout and Wreckage will fold those signals into the same service view. If a service isn't instrumented for traces, the Traces tab just stays dim instead of getting in your way.

## Design choices

Everything is read-only by default. The last thing I want is a triage tool accidentally mutating prod, so it starts in `RO` mode. If you want to run a suggested rollback or `kubectl` command from inside the TUI, you have to unlock elevated mode (`Ctrl+E`) and confirm the exact command before it runs. Every command it runs gets written to a local audit log.

Secrets also stay masked. Env diffs hide secret references and secret-looking keys, and logs get scrubbed for common tokens and credentials before anything gets exported to Markdown or JSON, or sent to an AI backend.

Running purely from a laptop has one big downside, though. If a pod OOMKills at 3 AM and you look at it at 9 AM, Kubernetes already expired the events and rotated the previous logs. You also end up juggling `kubectl port-forward` just to reach internal Prometheus or Tempo endpoints. To work around that, the same binary can run inside the cluster as `wrkg serve` with read-only RBAC. It keeps crash snapshots around for 24 hours, and your local Wreckage TUI connects to it with `--server`.

As for the AI part, it's completely optional. There's an embedded prompt pane in the TUI that attaches the redacted context for whichever signal you're looking at, and it hooks into whatever you already use locally (`claude`, `opencode`, `agy`, an API key, or Ollama). If you don't care about AI, just ignore it and hit `z` to zoom the evidence pane full height. If you want to skip the TUI in CI or feed structured, scrubbed evidence straight into Claude Code, OpenCode, or `agy`, pass `--json` (`wrkg -A --json`, `wrkg --export checkout-api --json`, `wrkg --list-sources --json`).

## Try it

If you don't want to point it at a real cluster yet, there's a `--demo` mode with a few fake incidents baked in:

```bash
brew install jpenagg/tap/wrkg
wrkg --demo
```

Or with Go:

```bash
go install github.com/jpenagg/wreckage/cmd/wrkg@latest
```

<img src="/static/wreckage-demo.gif" alt="15-second walkthrough of Wreckage triaging Kubernetes incidents in the terminal" width="1100" height="727" loading="lazy" decoding="async" />

It's still `v0.1.1` and pretty early. The code is Apache-2.0 on GitHub at [github.com/jpenagg/wreckage](https://github.com/jpenagg/wreckage). If you try it on a real cluster and hit weird edge cases, I'd genuinely like to hear about it.
